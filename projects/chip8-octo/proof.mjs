import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(readFileSync(join(here, 'brickwright-media.json'), 'utf8'));
const args = process.argv.slice(2);
const checkPlayer = args.length === 1 && args[0] === '--check-player';
const exportPlayer = args.length === 2 && args[0] === '--html';
assert(args.length === 0 || checkPlayer || exportPlayer,
    'Usage: node proof.mjs [--check-player | --html output.html]');
const destination = exportPlayer ? resolve(args[1]) : null;
const work = mkdtempSync(join(tmpdir(), 'media-lab-octo-'));
const run = (file, argv) => execFileSync(file, argv, {encoding: 'utf8', timeout: 60_000});

function unpack(slot, digest) {
    const archive = join(here, manifest.slots[slot]);
    assert.equal(createHash('sha256').update(readFileSync(archive)).digest('hex'), digest, archive);
    const target = join(work, slot);
    mkdirSync(target);
    run('tar', ['-xzf', archive, '-C', target, '--strip-components=1']);
    return target;
}

try {
    const web = unpack('octo', 'c065ae77891678c7b0dfaae613bff49b791fe372a7091ae0a6f3d55076009bf1');
    const c = unpack('cOcto', 'e160d02a05071bbd5a0d9b180ca9e5680be817f458a95e3af055749163f068ed');
    const cc = process.env.CC || 'cc';
    const cli = join(work, 'octo-cli');
    const replay = join(work, 'replay');
    run(cc, ['-std=c99', '-O2', '-DVERSION="1.2"', join(c, 'src', 'octo_cli.c'), '-lm', '-o', cli]);
    run(cc, ['-std=c99', '-O2', '-I', join(c, 'src'), join(here, 'replay.c'), '-lm', '-o', replay]);

    const source = join(here, manifest.slots.source);
    const original = readFileSync(source, 'utf8');
    const changed = original.replace('v0 += 8', 'v0 += 4').replace('0xA0', '0xF0');
    assert.notEqual(changed, original);
    const edited = join(work, 'edited.8o');
    writeFileSync(edited, changed);

    const compileWeb = (input, output) => run(process.execPath, [join(web, 'octo'), input, output]);
    const stagedRom = readFileSync(join(here, manifest.slots.rom));
    for (const [name, input] of [['original', source], ['edited', edited]]) {
        const rom = join(work, `${name}.ch8`);
        const cRom = join(work, 'c-octo.ch8');
        compileWeb(input, rom);
        run(cli, [input, cRom]);
        const bytes = readFileSync(rom);
        assert.deepEqual(bytes, readFileSync(cRom), `${name} compiler agreement`);
        if (name === 'original') assert.deepEqual(bytes, stagedRom, 'published ROM');
        else assert.notDeepEqual(bytes, stagedRom, 'the source edit must affect the ROM');
        run(replay, [rom, name]);
        console.log(`${name}: ROM agreement, full 64×32 frames, XOR, keypad, timer and reset passed.`);
    }

    const invalid = join(work, 'invalid.8o');
    writeFileSync(invalid, ': main\n    unknown-instruction\n');
    for (const [file, prefix] of [[process.execPath, [join(web, 'octo')]], [cli, []]]) {
        const rejectedRom = join(work, 'invalid.ch8');
        const failed = spawnSync(file, [...prefix, invalid, rejectedRom], {encoding: 'utf8', timeout: 5000});
        assert.ifError(failed.error);
        assert(failed.status > 0, `${file} must reject invalid source`);
        assert.equal(statSync(rejectedRom, {throwIfNoEntry: false})?.size ?? 0, 0,
            'rejected output must contain no ROM bytes');
    }
    console.log('Both compilers rejected invalid source without producing a ROM.');

    if (destination || checkPlayer) {
        const html = join(work, 'pulse-panel.html');
        run(process.execPath, [join(web, 'octo'), '--options', join(here, 'player-options.json'), source, html]);
        const upstreamLicense = readFileSync(join(web, 'LICENSE.txt'), 'utf8');
        const sampleLicense = readFileSync(join(here, 'LICENSE'), 'utf8');
        const page = readFileSync(html, 'utf8');
        const heading = '<p style="color:#d7f6e8;font:1rem system-ui">Press D or Right Arrow to move the marker.</p>';
        const player = `<!doctype html>\n<meta charset="utf-8">\n<title>Pulse Panel</title>\n<!--\n${upstreamLicense}\n${sampleLicense}\n-->\n` +
            page.replace('<body>', `<body>${heading}`).replace(/^[\t ]+$/gm, '');
        if (checkPlayer) {
            assert.equal(createHash('sha256').update(player).digest('hex'), manifest.playerSha256, 'player checksum');
            assert.deepEqual(Buffer.from(player), readFileSync(join(here, manifest.slots.player)), 'published player');
            console.log('The published offline player matches the pinned build.');
        } else {
            writeFileSync(destination, player, {flag: 'wx'});
            console.log(`Offline player written to ${destination}`);
        }
    }
} finally {
    rmSync(work, {recursive: true, force: true});
}
