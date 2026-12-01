// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(readFileSync(join(here, 'brickwright-media.json'), 'utf8'));
const rom = readFileSync(join(here, manifest.slots.bios));
assert.equal(rom.length, 8192);
assert.equal(createHash('sha256').update(rom).digest('hex'), manifest.release.sha256);
const sectors = readFileSync(join(here, manifest.slots.bootFixture));
assert.equal(sectors.length, 1024);
assert.equal(sectors.readUInt16LE(510), 0xaa55);

const board = resolve(process.env.BW_BOARD_DIR || join(here, '../../../bw-board'));
const load = path => import(pathToFileURL(join(board, path)));
const {I8086Machine, PCXT8086} = await load('src/i8086-machine.js');
const {InteractiveConsole} = await load('src/interactive-console.js');

function bootMachine(hooks = {}) {
    const machine = new I8086Machine(PCXT8086, hooks);
    const floppy = new Uint8Array(360 * 1024);
    floppy.set(sectors);
    machine.chips.fdc1.insert(0, floppy, {cylinders: 40, heads: 2, sectors: 9, bytesPerSector: 512});
    machine.loadRom(rom, 0x100000 - rom.length);
    machine.reset();
    return machine;
}

// The unbound PC7 reads high and the pinned ROM takes its fatal parity path.
const unbound = bootMachine();
for (let steps = 0; steps < 200_000 && unbound.cpu.ip !== 0xe876; steps++) unbound.step();
assert.equal(unbound.cpu.cs, 0xf000);
assert.equal(unbound.cpu.ip, 0xe876);
assert.equal(unbound.cpu.bx & 0xff, 0x14);

const machine = bootMachine({onPinChange (pin, level) {
    if (pin === 'ppi1.PB3') driveSwitches(level);
}});
function driveSwitches(highNibble) {
    // PB3 selects the high bank. Set no error status, one floppy, CGA 80,
    // four populated conventional RAM banks and no coprocessor.
    const input = highNibble ? 0x02 : 0x0d;
    for (let bit = 0; bit < 8; bit++) {
        assert.equal(machine.setInput('ppi1', 'c', bit, input & (1 << bit)), true);
    }
}
driveSwitches(false);

const io = new InteractiveConsole(machine, {perKeySteps: 15_000});
function expectText(needle, steps) {
    assert.ok(io.waitFor(needle, steps), `Missing ${needle}\n${io.compact()}`);
}

expectText('Press the Any Key', 5_000_000);
const post = io.compact();
const [brand, version, marker, typed] = manifest.expect;
for (const needle of [brand, version, 'RAM [ 640 KB OK ]', 'Video [ CGA ]', 'FDD [ 1 ]']) {
    assert.ok(post.includes(needle), post);
}
assert.match(post, /POST Error.*Key DMA/s);
io.tap(0x1c);
expectText(marker, 5_000_000);
assert.deepEqual(io.type(typed), []);
expectText(typed, 500_000);
console.log('GLaBIOS XT passed floppy boot, BIOS sector read, CGA output and keyboard echo after the POST warnings.');
