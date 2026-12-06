// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const fromProject = name => readFileSync(new URL(name, import.meta.url));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const manifest = JSON.parse(fromProject('brickwright-media.json'));
const sums = new Map(fromProject('SHA256SUMS').toString('utf8').trim().split('\n').map(line => {
    const [checksum, file] = line.split('  ');
    return [file, checksum];
}));
function verified(file) {
    const bytes = fromProject(file);
    assert.ok(sums.has(file), `Missing SHA-256 for ${file}`);
    assert.equal(sha256(bytes), sums.get(file), `${file} SHA-256 mismatch`);
    return bytes;
}

const player = verified(manifest.slots.rom);
const sdImage = verified(manifest.slots['sd-image']);
verified('LICENSE');
const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const {parseIhex, runMediaBundle} = await import(pathToFileURL(resolve(board, 'src/machine-media.js')));
assert.equal(parseIhex(player.toString('utf8')).origin, manifest.entry, 'load and entry addresses agree');

async function boot(image) {
    const {machine, applied, errors} = await runMediaBundle(manifest, {
        [manifest.slots.rom]: player,
        [manifest.slots['sd-image']]: image
    });
    assert.deepEqual(errors, []);
    assert.deepEqual(applied.toSorted(), ['rom', 'sd-image']);
    assert.equal(machine.cpu.pc, 0x1800);
    return machine;
}

const machine = await boot(sdImage);
const video = machine.chips.vga;
const observations = [
    {ms: 500, writes: 57353, blocks: 2, hash: 'e4f1883d3473953d79aca03c6fd60d907e9bbbb366f271cc9f9ebd5b3bdebb0b'},
    {ms: 1500, writes: 190633, blocks: 5, hash: '5f3da19539f05bee3d90224e1f9b0bd6c38aea95d8bb69de424a89cff2febe9b'},
    {ms: 3000, writes: 390764, blocks: 9, hash: 'a7f8d199fe273d74cd5c51366ec22535ad7624d3968a1946ad54d2ab1b1306ec'},
    {ms: 6000, writes: 790756, blocks: 17, hash: 'f113bcb4e15dcd9d9444d325fae63546c6150c54a333720db81fe0a9102be713'}
];
for (const {ms, writes, blocks, hash} of observations) {
    machine.advanceToMs(ms);
    assert.equal(machine.chips.sd1.streamBlock, blocks, `SPI stream at ${ms} ms`);
    assert.equal(video.frame, writes, `framebuffer bus writes at ${ms} ms`);
    assert.equal(sha256(video.getFrame()), hash, `framebuffer contents at ${ms} ms`);
    assert.deepEqual(video.getFrame(), machine.mem.subarray(0x2000, 0x4000));
    console.log(`${ms} ms: ${blocks} SD blocks queued, ${writes} framebuffer writes, SHA-256 ${hash}`);
}

const blank = await boot(new Uint8Array(512));
blank.advanceToMs(1500);
assert.ok(blank.chips.sd1.streaming, 'the control still speaks SPI and reads the card');
assert.deepEqual(blank.chips.vga.getFrame(), new Uint8Array(8192), 'a blank card cannot reproduce the clip');
console.log('Blank-card control reached the SPI stream with a black framebuffer.');
