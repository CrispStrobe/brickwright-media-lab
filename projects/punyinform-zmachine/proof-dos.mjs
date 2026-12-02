// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const [dosZip, flag, output, extra] = process.argv.slice(2);
assert(dosZip && (!flag || flag === '--image' && output) && !extra,
    'Usage: node proof-dos.mjs /path/to/frotz255.zip [--image output.img]');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const asset = path => readFileSync(new URL(path, import.meta.url));
const manifest = JSON.parse(asset('brickwright-media.json'));
const story = asset(manifest.slots.story.url);
assert.equal(story.length, manifest.slots.story.size, 'Relay Room story length');
assert.equal(sha256(story), manifest.slots.story.sha256, 'Relay Room story SHA-256');
const release = JSON.parse(asset('frotz-dos-release.json'));
const input = statSync(dosZip);
assert(input.isFile() && input.size === release.archive.size, 'Choose the original Frotz 2.55 DOS ZIP');
const frotz = readFileSync(dosZip);
assert.equal(frotz.length, release.archive.size, 'Frotz DOS archive length');
assert.equal(sha256(frotz), release.archive.sha256, 'Frotz DOS archive SHA-256');
const floppy = Uint8Array.from(asset('../dos-guest-media/freedos-720.img'));
assert.equal(sha256(floppy), 'd1b2f735daab1adc838653c3cf4cae442d7be0f86b546da178728f3046f9eb93',
    'FreeDOS XT floppy SHA-256');

const board = resolve(process.env.BW_BOARD_DIR || fileURLToPath(new URL('../../../bw-board', import.meta.url)));
const load = path => import(pathToFileURL(join(board, path)));
const {I8086Machine, PCXT8086} = await load('src/i8086-machine.js');
const {buildBios} = await load('scripts/build-bios.mjs');
const {InteractiveConsole} = await load('src/interactive-console.js');
const {injectFile, readFile} = await load('src/dos-fat-inject.js');
const bios = buildBios().bytes;
const geometry = {cylinders: 80, heads: 2, sectors: 9, bytesPerSector: 512};

function readDosRelease() {
    // Unpack the precise bytes that passed validation, even if the input file
    // changes while the proof runs. Only the two named members reach the guest.
    const scratch = mkdtempSync(join(tmpdir(), 'relay-room-dos-'));
    try {
        const archive = join(scratch, 'frotz.zip');
        writeFileSync(archive, frotz, {flag: 'wx'});
        const files = Object.entries(release.guestFiles).map(([name, {member, sha256: expected}]) => {
            const bytes = execFileSync('unzip', ['-p', archive, member], {
                timeout: 5000, maxBuffer: 128 * 1024
            });
            assert.equal(sha256(bytes), expected, `${name} SHA-256`);
            return [name, bytes];
        });
        const executable = files.find(([name]) => name === 'FROTZ.EXE')[1];
        assert.equal(executable.toString('ascii', 0, 2), 'MZ', 'the interpreter is a DOS executable');
        assert.ok(executable.includes(release.runtimeMarker, 'ascii'), 'pinned DOS executable runtime marker');
        console.log('Verified the publisher DOS executable and notice. The executable contains its recorded Borland marker.');
        return files;
    } finally {
        rmSync(scratch, {recursive: true, force: true});
    }
}

const files = [
    ...readDosRelease(), ['RELAY.Z5', story], ['RELAY.INF', asset(manifest.slots.source)],
    ['LICGAME.TXT', asset('LICENSE')], ['LICPUNY.TXT', asset('LICENSE.punyinform')],
    ['PLAY.BAT', Buffer.from('@ECHO OFF\r\nFROTZ RELAY.Z5\r\n')]
];
let image = floppy;
for (const [name, bytes] of files) {
    assert.equal(readFile(image, name), null, `${name} must not replace a boot disk file`);
    image = injectFile(image, name, bytes);
    assert.deepEqual(Buffer.from(readFile(image, name)), bytes, `${name} FAT12 readback`);
}

function boot(disk) {
    const machine = new I8086Machine(PCXT8086);
    machine.loadRom(bios);
    const fdc = machine.chips.fdc1;
    fdc.insert(0, disk.slice(), geometry);
    machine.reset();

    const io = new InteractiveConsole(machine, {perKeySteps: 15000});
    const rows = () => io.screen().match(/.{80}/g).map(row => row.trim()).filter(Boolean);
    function waitFor(match) {
        for (let batch = 0; batch <= 250; batch++) {
            if (match(rows())) return;
            if (batch < 250) io.spin(100_000);
        }
        assert.fail(rows().join('\n'));
    }
    function command(text, match) {
        // DOS Frotz can block for the keyboard and drop characters if the
        // PC/XT BIOS buffer fills during a synthetic paste.
        for (const key of text + '\n') {
            assert.deepEqual(io.type(key), []);
            io.spin(25_000);
        }
        waitFor(match);
    }
    const contains = text => lines => lines.some(line => line.includes(text));
    const dosPrompt = lines => /[A-Z]:\\?>$/i.test(lines.at(-1) || '');
    waitFor(dosPrompt);
    command('PLAY', contains('Read the lamp, then bridge'));
    return {command, contains, dosPrompt, capture() {
        assert.equal(fdc.phase, 'command', 'floppy is still busy');
        assert.equal(fdc.exec, null, 'floppy has an active command');
        return fdc.drives[0].image.slice();
    }};
}

const original = boot(image);
const {contains} = original;
original.command('take jumper', contains('Taken.'));
original.command('north', contains('Two test posts'));
original.command('examine relay', contains('The relay is open.'));
original.command('put jumper in relay', contains('The relay clicks.'));
original.command('save', contains('Default is "RELAY.qzl"'));
original.command('', contains('Ok.'));
original.command('quit', contains('Are you sure you want to quit?'));
original.command('yes', contains('Hit any key to exit'));
original.command(' ', original.dosPrompt);

const saved = original.capture();
assert.equal(readFile(image, 'RELAY.QZL'), null, 'save must not change the prepared image');
const quetzal = Buffer.from(readFile(saved, 'RELAY.QZL'));
assert.equal(quetzal.toString('ascii', 0, 4), 'FORM');
assert.equal(quetzal.toString('ascii', 8, 12), 'IFZS');

const fresh = boot(saved);
fresh.command('restore', contains('Default is "RELAY.qzl"'));
fresh.command('', contains('Ok.'));
fresh.command('examine relay', contains('The relay is closed. The lamp glows green.'));
fresh.command('inventory', contains('You are empty handed.'));
console.log('FreeDOS XT solved Relay Room and restored its saved state after a fresh boot.');

if (output) {
    writeFileSync(output, image, {flag: 'wx'});
    console.log(`Prepared boot floppy: ${output}`);
}
