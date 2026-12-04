// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const board = resolve(process.env.BW_BOARD_DIR ||
    fileURLToPath(new URL('../../../bw-board', import.meta.url)));
const load = path => import(pathToFileURL(resolve(board, path)));
const {createZ80Target} = await load('src/z80-target-factory.js');
const {CPM64K} = await load('src/z80-machine.js');
const manifest = JSON.parse(readFileSync(new URL('brickwright-media.json', import.meta.url)));
const basic = readFileSync(new URL(manifest.slots.com, import.meta.url));
assert.equal(createHash('sha256').update(basic).digest('hex'), manifest.components[0].sha256);

const rom = name => new Uint8Array(readFileSync(resolve(board, 'roms/cpm', name)));
const config = {...CPM64K, ports: [...CPM64K.ports, {kind: 'vdp', name: 'vdp1', at: 0x98}]};
const {adapter, target} = await createZ80Target({
    config,
    cpmSystem: {
        ccpBdos: rom('cpm22-64k.bin'),
        bios: rom('bios-vdp.bin'),
        files: {'BBCBASIC.COM': basic}
    }
});
const {machine} = adapter;
const vdp = machine.chips.vdp1;
assert.ok(vdp, 'The Z80 machine exposes the TMS9918A');

const screenRows = () => Array.from({length: 24}, (_, row) => {
    const start = vdp.nameBase + row * 40;
    return String.fromCharCode(...vdp.vram.subarray(start, start + 40));
});
function waitFor(expected) {
    for (let batch = 0; batch <= 2400; batch++) {
        const rows = screenRows();
        if (expected.test(rows.map(row => row.trimEnd()).join('\n'))) return rows;
        for (let step = 0; step < 400; step++) machine.step();
    }
    assert.fail(`Missing ${expected}\n${screenRows().join('\n')}`);
}

function enter(line) {
    for (const byte of Buffer.from(line + '\r')) assert.ok(target.sendSerial(byte));
}

waitFor(/^A>\s*$/m);
enter('DIR');
waitFor(/BBCBASIC\s+COM[\s\S]*\nA>\s*$/);
enter('BBCBASIC');
waitFor(/BBC BASIC \(Z80\) Version 5\.00[\s\S]*\n>\s*$/);

for (const [expression, expected] of [['2+2', 4], ['7*6', 42]]) {
    enter('PRINT ' + expression);
    const rows = waitFor(new RegExp(`^ +${expected} *\\n>\\s*$`, 'm'));
    const row = rows.findIndex(line => line.trim() === String(expected));
    const col = rows[row].indexOf(String(expected));
    const nextFrame = vdp.frame;
    for (let step = 0; vdp.frame === nextFrame && step < 10; step++) {
        for (let index = 0; index < 4000; index++) machine.step();
    }

    const frame = target.video();
    assert.equal(frame.mode, 'text');
    assert.equal(frame.signal, true);
    assert.deepEqual([frame.width, frame.height], [256, 192]);
    assert.ok(frame.frame > nextFrame, 'The guest advances to a new video frame');

    const background = frame.rgba.slice(0, 4);
    for (let digit = 0; digit < String(expected).length; digit++) {
        let foreground = 0;
        for (let y = row * 8; y < (row + 1) * 8; y++) {
            const left = 8 + (col + digit) * 6;
            for (let x = left; x < left + 6; x++) {
                const pixel = (y * frame.width + x) * 4;
                if (frame.rgba.subarray(pixel, pixel + 4).some((value, i) => value !== background[i])) foreground++;
            }
        }
        assert.ok(foreground > 0 && foreground < 48, 'A visible digit is drawn in the result cell');
    }
    console.log(`PRINT ${expression} displayed ${expected} on the 256 × 192 TMS9918A.`);
}
