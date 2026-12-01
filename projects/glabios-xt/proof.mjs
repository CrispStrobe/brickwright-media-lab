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
const args = process.argv.slice(2);
assert.ok(args.length === 0 || (args.length === 1 && args[0] === '--firmware-profile'),
    'Usage: node proof.mjs [--firmware-profile]');
const firmwareProfile = args.length === 1;
const {I8086Machine, PCXT8086, PCXT8086_FIRMWARE} = await load('src/i8086-machine.js');
const {InteractiveConsole} = await load('src/interactive-console.js');
const config = firmwareProfile ? PCXT8086_FIRMWARE : PCXT8086;
assert.ok(config, 'The selected bw-board checkout does not export PCXT8086_FIRMWARE');

function mount(machine) {
    const floppy = new Uint8Array(360 * 1024);
    floppy.set(sectors);
    machine.chips.fdc1.insert(0, floppy, {cylinders: 40, heads: 2, sectors: 9, bytesPerSector: 512});
    machine.reset();
}

function bootMachine(hooks = {}) {
    const machine = new I8086Machine(config, hooks);
    machine.loadRom(rom, 0x100000 - rom.length);
    mount(machine);
    return machine;
}

async function bootFirmwareTarget() {
    const {createDebugTarget} = await load('src/debug-target-factory.js');
    const {adapter, target} = await createDebugTarget('i8086', {
        config, rom, romAt: 0x100000 - rom.length
    });
    assert.ok(target, 'Missing the functional 8086 debug target');
    mount(adapter.machine);
    return {
        consoleTarget: {
            step: () => adapter.machine.step(),
            keyIn: code => target.keyIn(code),
            mem: adapter.machine.mem
        },
        video: () => target.video()
    };
}

function bootLegacy() {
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
    return machine;
}

const boot = firmwareProfile ? await bootFirmwareTarget() : {consoleTarget: bootLegacy()};
const io = new InteractiveConsole(boot.consoleTarget, {perKeySteps: 15_000});
function expectText(needle, steps) {
    assert.ok(io.waitFor(needle, steps), `Missing ${needle}\n${io.compact()}`);
}

const [brand, version, marker, typed] = manifest.expect;
if (!firmwareProfile) {
    expectText('Press the Any Key', 5_000_000);
    assert.match(io.compact(), /POST Error.*Key DMA/s);
    assert.ok(io.compact().includes(version), io.compact());
    io.tap(0x1c);
}

expectText(marker, 5_000_000);
const post = io.compact();
const expectedPost = [brand, 'RAM [ 640 KB OK ]', 'Video [ CGA ]', 'FDD [ 1 ]'];
const frame = boot.video?.();
if (firmwareProfile) {
    assert.doesNotMatch(post, /POST Error|Press the Any Key/i);
    assert.equal(frame.mode, 3);
    assert.ok(frame.width > 0 && frame.height > 0);
}
for (const needle of expectedPost) assert.ok(post.includes(needle), post);
assert.deepEqual(io.type(typed), []);
expectText(typed, 500_000);
if (frame) {
    const after = boot.video();
    assert.ok(after.frame > frame.frame, 'keyboard echo did not invalidate the video frame');
    assert.ok(after.rgba.some((byte, index) => byte !== frame.rgba[index]),
        'the host debug target did not render the echoed keys');
}
console.log(firmwareProfile ?
    'GLaBIOS XT passed clean POST and booted the floppy without host input.' :
    'GLaBIOS XT booted the floppy after the POST warnings.');
console.log('BIOS sector read, CGA output and keyboard echo passed.');
