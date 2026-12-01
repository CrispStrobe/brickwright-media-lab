import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const asset = path => readFileSync(new URL(path, import.meta.url));
const manifest = JSON.parse(asset('brickwright-media.json'));
const {url, sha256} = manifest.slots.floppy;
const floppy = asset(url);
const {geometry} = manifest.floppy;
assert.equal(manifest.license, 'BSD-3-Clause');
assert.equal(createHash('sha256').update(asset(manifest.licenseFile)).digest('hex'), manifest.release.licenseSha256);
assert.equal(floppy.length, geometry.cylinders * geometry.heads * geometry.sectors * geometry.bytesPerSector);
assert.equal(createHash('sha256').update(floppy).digest('hex'), sha256);
const board = resolve(process.env.BW_BOARD_DIR || fileURLToPath(new URL('../../../bw-board', import.meta.url)));
const load = path => import(pathToFileURL(resolve(board, path)));
const {I8086Machine, PCXT8086} = await load('src/i8086-machine.js');
const {buildBios} = await load('scripts/build-bios.mjs');
const {InteractiveConsole} = await load('src/interactive-console.js');

function boot(disk) {
    const machine = new I8086Machine(PCXT8086);
    machine.loadRom(buildBios().bytes);
    machine.chips.fdc1.insert(0, disk, geometry);
    machine.reset();

    const io = new InteractiveConsole(machine, {perKeySteps: 15000});
    const rows = () => io.screen().match(/.{80}/g).map(row => row.trim()).filter(Boolean);
    function waitFor(match, label) {
        for (let batch = 0; batch < 360; batch++) {
            if (match(rows())) return;
            io.spin(100_000);
        }
        assert.fail(`Missing ${label}\n${rows().join('\n')}`);
    }

    const [monitor, realMode, login] = manifest.expect;
    waitFor(lines => lines.some(line => line.includes(monitor)), 'boot monitor');
    io.tap(0x01);
    waitFor(lines => lines.at(-1) === 'fd0>', 'boot monitor command prompt');
    assert.deepEqual(io.type('rootdev=fd0\nboot\n'), []);
    waitFor(lines => lines.some(line => line.startsWith('Please enter date:')), 'XT date prompt');
    assert.ok(rows().includes(realMode));
    assert.ok(rows().some(line => /Memory size =\s+640K.*RAM disk =\s+0K/.test(line)));
    assert.deepEqual(io.type('010196120000\n'), []);
    waitFor(lines => lines.at(-1) === login, 'login');
    assert.deepEqual(io.type('root\n'), []);
    waitFor(lines => lines.at(-1) === '#', 'root shell');

    function command(line, expected) {
        assert.deepEqual(io.type(line + '\n'), []);
        waitFor(lines => lines.includes(expected) && lines.at(-1) === '#', line);
    }
    return {command, capture: () => machine.chips.fdc1.drives[0].image.slice()};
}

const greeting = manifest.expect[3];
const marker = 'minix-xt-floppy-write';
const mounted = boot(Uint8Array.from(floppy));
mounted.command(`echo ${greeting}`, greeting);
mounted.command(`echo ${marker} > /bwprobe.txt; sync; echo disk-ready`, 'disk-ready');
const saved = mounted.capture();
assert.equal(saved.length, floppy.length);
assert.notEqual(createHash('sha256').update(saved).digest('hex'), sha256);
boot(saved).command('cat /bwprobe.txt', marker);
console.log('MINIX 1.7.5: 8086 real mode, floppy root, XT date, root shell and fresh-boot file readback passed.');
