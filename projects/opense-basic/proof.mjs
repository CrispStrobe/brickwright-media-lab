// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const at = name => new URL(name, import.meta.url);
const manifest = JSON.parse(readFileSync(at('brickwright-media.json')));
const rom = readFileSync(at(manifest.slots.rom));
assert.equal(rom.length, manifest.rom.bytes);
assert.equal(createHash('sha256').update(rom).digest('hex'), manifest.rom.sha256, 'OpenSE BASIC ROM');
assert.match(readFileSync(at('copyright'), 'utf8'), /^License: GPL-2\+ or CC-BY-SA-3$/m);

const board = process.env.BW_BOARD_DIR || fileURLToPath(at('../../../bw-board/'));
const load = name => import(pathToFileURL(resolve(board, name)));
const {createZ80Target} = await load('src/z80-target-factory.js');
const {zxScreenText} = await load('src/zx-ula.js');
const {applyMedia} = await load('src/machine-media.js');
const {adapter, target} = await createZ80Target({config: {
    clockHz: 3_500_000,
    regions: [{kind: 'rom', start: 0x0000, end: 0x3fff}],
    ula: true
}});
const {machine} = adapter;

const keys = {' ': ['space'], '*': ['sym', 'b'], '"': ['sym', 'p']};
function step(count) {
    for (let n = 0; n < count; n++) machine.step();
}
function press(names) {
    assert.equal(target.setKeys(names), true);
    step(50_000);
    assert.equal(target.setKeys([]), true);
    step(50_000);
}
function command(text) {
    for (const char of text) press(keys[char] ?? [char.toLowerCase()]);
    press(['enter']);
}
function waitFor(expected) {
    for (let tries = 0; tries < 100; tries++) {
        const rows = zxScreenText(machine.mem);
        if (expected.test(rows.filter(Boolean).join('\n'))) return rows;
        step(20_000);
    }
    assert.fail(`Missing ${expected}\n${zxScreenText(machine.mem).join('\n')}`);
}

function assertRenderedLine(row, columns) {
    assert.ok(row >= 0, 'output row is present');
    const frame = target.video();
    assert.equal(frame.signal, true);
    assert.deepEqual([frame.width, frame.height], [288, 224]);
    // Check the output glyphs in the published video frame as well as bitmap RAM.
    for (let col = 0; col < columns; col++) {
        const left = 16 + col * 8;
        const top = 16 + row * 8;
        const paper = frame.rgba[(top * frame.width + left) * 4];
        let ink = 0;
        for (let y = top; y < top + 8; y++) {
            for (let x = left; x < left + 8; x++) {
                if (frame.rgba[(y * frame.width + x) * 4] !== paper) ink++;
            }
        }
        assert.ok(ink > 0 && ink < 64, `rendered output glyph ${col + 1}`);
    }
}

function tapeBlock(flag, bytes) {
    const content = Buffer.from([flag, ...bytes]);
    const length = Buffer.alloc(2);
    length.writeUInt16LE(content.length + 1);
    const checksum = content.reduce((xor, byte) => xor ^ byte, 0);
    return Buffer.concat([length, content, Buffer.from([checksum])]);
}

// Project-owned BASIC listing: 10 PRINT "TAPE READY".
const line = Buffer.from([0xf5, 0x22, ...Buffer.from('TAPE READY'), 0x22, 0x0d]);
const body = Buffer.concat([Buffer.from([0, 10, line.length, 0]), line]);
const header = Buffer.concat([
    Buffer.from([0]), Buffer.from('BW LESSON '), Buffer.from([body.length, 0, 10, 0, body.length, 0])
]);
const tape = Buffer.concat([tapeBlock(0, header), tapeBlock(0xff, body)]);
const media = applyMedia({kind: manifest.machine, adapter, machine}, {rom, tape});
assert.deepEqual(media.errors, []);
assert.deepEqual(media.applied.toSorted(), ['rom', 'tape']);

try {
    waitFor(/Nine Tiles Networks Ltd/);
    command('print 6*7');
    waitFor(/^42\nOK, 0:1$/m);
    assert.equal(machine.tape.pos, 0, 'interactive BASIC did not consume the tape');

    command('load ""');
    waitFor(/^TAPE READY\nOK, 10:1$/m);
    assert.equal(machine.tape.pos, 2, 'LOAD used the header and data blocks');

    command('10 print "2026"');
    command('run');
    const rows = waitFor(/^2026\nOK, 10:1$/m);
    assertRenderedLine(rows.indexOf('2026'), 4);
    console.log('OpenSE BASIC computed 42, loaded the original TAP, and ran the keyboard-edited listing on Spectrum 48K.');

    if (process.argv[2] === '--source-taps') {
        assert.equal(process.argv.length, 5, 'Usage: node proof.mjs --source-taps ORIGINAL.tap EDITED.tap');
        for (const [file, sum, half] of [
            [process.argv[3], 55, 'HALF=27.5'],
            [process.argv[4], 91, 'HALF=45.5']
        ]) {
            const mounted = applyMedia({kind: manifest.machine, adapter, machine}, {tape: readFileSync(file)});
            assert.deepEqual(mounted, {applied: ['tape'], errors: []});
            command('load ""');
            const rows = waitFor(new RegExp(`^SUMSQ=${sum}\n${half.replace('.', '\\.')}$`, 'm'));
            assert.equal(machine.tape.pos, 2, 'LOAD consumed the program header and data');
            assertRenderedLine(rows.indexOf(half), half.length);
        }
        console.log('OpenSE BASIC ran the original and edited source-built tapes with the expected integer and fractional results.');
    }
} finally {
    target.destroy?.();
}
