// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sha256} from './build-rom.mjs';
import {prepareMedia, verifyPublication} from './package.mjs';

const args = process.argv.slice(2);
assert.ok(args.length === 0 || (args.length === 1 && args[0] === '--machine-vsync'),
    'Usage: node proof.mjs [--machine-vsync]');
const machineVsync = args.length === 1;
const prepared = prepareMedia();
verifyPublication(prepared);
const {rom, decoder, variants: [original, extraBW]} = prepared;
assert.ok(process.env.BW_BOARD_DIR, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const {runMediaBundle} = await import(pathToFileURL(resolve(process.env.BW_BOARD_DIR, 'src/machine-media.js')));

function runResetRom(machine, entry) {
    machine.reset();
    assert.equal(machine.cpu.pc, 0x8000, 'CPU starts at the ROM reset vector');
    for (let step = 0; machine.cpu.pc !== entry && step < 4096; step++) machine.step();
    assert.equal(machine.cpu.pc, entry, 'ROM jumps to the decoder in RAM');
    assert.deepEqual(Buffer.from(machine.mem.subarray(entry, entry + decoder.length)), decoder);
}

async function boot({sd, manifest}, connected = true) {
    const machineConfig = {
        ...manifest.machineConfig,
        chips: manifest.machineConfig.chips.map(chip => chip.kind === 'framebuffer' ?
            {...chip, nmi: connected && machineVsync} : chip)
    };
    const slots = Object.fromEntries(Object.entries(manifest.slots).map(([id, ref]) => [id, ref.url]));
    const {machine, errors, applied} = await runMediaBundle(
        {machine: manifest.machine, machineConfig, slots},
        {[slots['sd-image']]: sd, [slots.rom]: rom}
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(applied.toSorted(), ['rom', 'sd-image']);
    assert.deepEqual(machine.mem.subarray(0x0300, 0x0300 + decoder.length), new Uint8Array(decoder.length),
        'the host has not installed the decoder in RAM');
    runResetRom(machine, 0x0300);
    return machine;
}

function advanceToSync(machine, sync) {
    machine.advanceToMs(sync * 1000 / 60);
    if (!machineVsync) machine.nmi();
}

async function checkPlayback(label, sd, final) {
    const machine = await boot(sd);
    const vga = machine.chips.vga;
    const visiblePixels = () => vga.getFrame().filter((_, index) => index % 128 < 100);
    const observations = new Map([
        [60, [7942, '3426aa042f1b81479f5aecb290b0ed2c181658fee7076165c42a18fe7abed9c3']],
        [120, [9998, '931238a0897fd059326ef1ed8cb8f9180cd70fd2e22e2af9e8555cdaa8821955']],
        [360, final]
    ]);
    let intro;
    for (let sync = 1; sync <= 360; sync++) {
        advanceToSync(machine, sync);
        if (!observations.has(sync)) continue;
        const [writes, digest] = observations.get(sync);
        assert.equal(vga.frame, writes, `${label}: framebuffer bus writes at sync ${sync}`);
        assert.equal(sha256(vga.getFrame()), digest, `${label}: framebuffer contents at sync ${sync}`);
        assert.deepEqual(vga.getFrame(), machine.mem.subarray(0x2000, 0x4000));
        if (sync === 120) intro = visiblePixels();
        console.log(`${label} VSYNC ${sync}: ${writes} framebuffer writes, SHA-256 ${digest}`);
    }

    // Retain the same SD card and RAM to prove that a CPU reset restarts playback.
    const writesBeforeReset = vga.frame;
    runResetRom(machine, 0x0300);
    for (let sync = 361; sync <= 480; sync++) advanceToSync(machine, sync);
    assert.equal(vga.frame - writesBeforeReset, 9998, `${label}: intro write count after reset`);
    assert.deepEqual(visiblePixels(), intro, `${label}: visible intro after reset`);
    console.log(`${label}: CPU reset replayed the intro from the same SD card.`);
}
await checkPlayback('Original', original, [32514, 'eb5bec5e3dccfbfcf3580751232b87279f81f059ad627b84648a6f9d171e6b68']);
await checkPlayback('Extra BW', extraBW, [32520, '1bbbbdfc4096796cf0b6ec41975dba67ee7dcabddd1171b160d83d7b5a03638c']);

const disconnected = await boot(original, false);
disconnected.advanceToMs(2000);
assert.deepEqual(disconnected.chips.vga.getFrame(), new Uint8Array(8192));
assert.equal(disconnected.chips.vga.frame, 6400, 'only the first screen clear completes without VSYNC');
console.log('Disconnecting VSYNC held the decoder at its first sync wait.');
