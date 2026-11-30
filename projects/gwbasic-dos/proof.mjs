// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const read = name => readFileSync(new URL(name, import.meta.url));
const board = process.env.BW_BOARD_DIR || fileURLToPath(new URL('../../../bw-board/', import.meta.url));
const {runI8086FloppyBundle, screenText} =
    await import(pathToFileURL(resolve(board, 'src/machine-media-i8086.js')));
const {buildBios} = await import(pathToFileURL(resolve(board, 'scripts/build-bios.mjs')));
const manifest = JSON.parse(read('brickwright-media.json'));
const slot = manifest.slots.floppy;
const image = read(slot.url);
assert.equal(createHash('sha256').update(image).digest('hex'), slot.sha256);
const scan = {' ': 0x39, '\r': 0x1c, '=': 0x0d, '1': 0x02, '2': 0x03, '7': 0x08, '0': 0x0b,
    f: 0x21, i: 0x17, n: 0x31, o: 0x18, r: 0x13, t: 0x14, u: 0x16};
const changes = [
    [/GW-BASIC RESULT +91\s+Ok/i, '20 for i=1 to 7\r'],
    [/20 for i=1 to 7/i, 'run\r']
];
let phase = 0;
let keys = [];
const {machine, screen} = runI8086FloppyBundle({...manifest, slots: {floppy: slot.url}}, {[slot.url]: image}, {
    romBytes: buildBios().bytes,
    onStep (guest, tick) {
        if (tick % 10000) return;
        if (keys.length) {
            guest.keyIn(keys.shift());
            return;
        }
        const change = changes[phase];
        if (!change || !change[0].test(screenText(guest))) return;
        phase++;
        keys = [...change[1]].flatMap(character => [scan[character], scan[character] | 0x80]);
    }
});
assert.equal(phase, changes.length, screen);
assert.match(screen, /GW-BASIC RESULT +140\s+Ok/i);
const savedImage = Buffer.from(machine.chips.fdc1.drives[0].image);
const sectorBytes = savedImage.readUInt16LE(11);
const entries = savedImage.readUInt16LE(17);
const rootOffset = (savedImage.readUInt16LE(14) + savedImage[16] * savedImage.readUInt16LE(22)) * sectorBytes;
const dataOffset = rootOffset + Math.ceil(entries * 32 / sectorBytes) * sectorBytes;
let saved;
for (let i = 0; i < entries; i++) {
    const entry = rootOffset + i * 32;
    if (savedImage.toString('ascii', entry, entry + 11) !== 'RESULT  TXT') continue;
    const cluster = savedImage.readUInt16LE(entry + 26);
    const offset = dataOffset + (cluster - 2) * savedImage[13] * sectorBytes;
    saved = savedImage.subarray(offset, offset + savedImage.readUInt32LE(entry + 28));
    break;
}
assert.ok(saved, 'Missing DOS file RESULT.TXT');
assert.equal(saved.toString('ascii').split('\x1a')[0].trim(), '140');
console.log('PC/XT booted GW-BASIC, accepted a keyboard edit, and wrote the recalculated result 140 to disk.');
