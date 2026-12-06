// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const media = name => new URL(`../dos-guest-media/${name}`, import.meta.url);
const artifacts = JSON.parse(readFileSync(media('artifacts.json')));
const manifest = JSON.parse(readFileSync(media('brickwright-at.json')));
const vgaArtifacts = JSON.parse(readFileSync(new URL('vga-artifacts.json', import.meta.url)));
function verified(url, artifact) {
    const bytes = readFileSync(url);
    assert.deepEqual({bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex')},
        artifact, url.pathname.split('/').at(-1));
    return bytes;
}
function member(archive, name) {
    return execFileSync('unzip', ['-p', fileURLToPath(archive), name], {maxBuffer: 2 * 1024 * 1024});
}
const {url, sha256} = manifest.slots.floppy;
assert.equal(artifacts[url].sha256, sha256);
const boot = verified(media(url), artifacts[url]);
const dojs = new URL('dojs-vga.zip', import.meta.url);
const x87 = media('emu387.zip');
verified(dojs, vgaArtifacts['dojs-vga.zip']);
verified(x87, artifacts['emu387.zip']);

const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const load = name => import(pathToFileURL(resolve(board, name)));
const {createI80386Adapter} = await load('src/i80386-adapter.js');
const {renderI80386VgaFrame} = await load('src/experimental/i80386-vga-frame.js');
const {buildFat16} = await load('src/experimental/i80386-fat16.js');
const {applyMedia} = await load('src/machine-media.js');
const {injectFile, readFile} = await load('src/dos-fat-inject.js');
const {InteractiveConsole} = await load('src/interactive-console.js');
const bios = readFileSync(resolve(board, 'roms/free-at-bios/BIOS-bochs-legacy'));
const vga = readFileSync(resolve(board, 'roms/free-at-bios/vgabios-lgpl.bin'));

const dosText = lines => Buffer.from([...lines, ''].join('\r\n'), 'ascii');
const sketch = dosText([
    '// Original Brickwright DOjS exercise with the edited initial position.',
    'var squareX = 88;',
    'var save = false;',
    'function Setup() {',
    '    SetFramerate(12);',
    '    OutPortByte(0x3c6, 255);',
    '    OutPortByte(0x3c8, 10);',
    '    OutPortByte(0x3c9, 0);',
    '    OutPortByte(0x3c9, 63);',
    '    OutPortByte(0x3c9, 0);',
    '}',
    'function Loop() {',
    '    ClearScreen(0);',
    '    FilledBox(squareX, 32, squareX + 31, 63, 10);',
    '    if (save) {',
    '        SaveBmpImage("A:\\\\FRAME.BMP");',
    '        save = false;',
    '    }',
    '}',
    'function Input(event) {',
    '    if ((event.key & 255) === 32) {',
    '        squareX = 144;',
    '        save = true;',
    '    }',
    '}'
]);
const startup = dosText([
    '@ECHO OFF', 'C:', 'SET 387=N', 'SET EMU387=C:\\EMU387.DXE', 'CWSDPMI -p -s-',
    'DOJS -r -w 320 -b 8 -s -f -t -j A:\\JSLOG.TXT A:\\SKETCH.JS',
    'A:'
]);
let floppy = Uint8Array.from(boot);
floppy = injectFile(floppy, 'SKETCH.JS', sketch);
floppy = injectFile(floppy, 'RUNJS.BAT', startup);

const geometry = {cylinders: 306, heads: 4, sectors: 17};
const files = [
    ['DOJS.EXE', member(dojs, 'dojs.exe')],
    ['JSBOOT.ZIP', member(dojs, 'JSBOOT.ZIP')],
    ['CWSDPMI.EXE', member(dojs, 'CWSDPMI.EXE')],
    ['LICENSE.TXT', member(dojs, 'LICENSE')],
    ['COPYING.CWS', member(dojs, 'COPYING.CWS')],
    ['EMU387.DXE', member(x87, 'bin/emu387.dxe')],
    ['COPYING.DJ', member(x87, 'copying.dj')],
    ['COPYING', member(x87, 'copying')]
].map(([shortName, bytes]) => {
    const [name, ext = ''] = shortName.split('.');
    return {name: name.padEnd(8) + ext.padEnd(3), bytes};
});
const {image: hdd} = buildFat16({geometry, volLabel: 'DOJS LAB', files});

const adapter = createI80386Adapter({profile: manifest.machineConfig});
const {machine} = adapter;
const {applied, errors} = applyMedia({kind: manifest.machine, adapter, machine},
    {bios, floppy, hdd, 'vga-rom': vga});
assert.deepEqual(errors, []);
assert.deepEqual(applied.toSorted(), ['bios', 'floppy', 'hdd', 'vga-rom']);
machine.reset();

const terminal = new InteractiveConsole({
    step: () => machine.step(),
    keyIn: code => adapter.keyIn(code),
    mem: {subarray: (start, end) => Uint8Array.from({length: end - start},
        (_, i) => machine._read386(start + i))}
}, {perKeySteps: 20_000});
const screen = () => terminal.screen().match(/.{80}/g).map(row => row.trimEnd()).join('\n').trimEnd();
const prompt = /(?:^|\n)A:\\>$/i;
function waitFor(accept, label, attempts = 450) {
    for (let i = 0; i < attempts; i++) {
        if (accept()) return;
        adapter.advanceNs(100_000_000);
    }
    const log = readFile(machine.chips.fdc1.drives[0].image, 'JSLOG.TXT');
    assert.fail(`${label}:\n${screen()}\n${log ? Buffer.from(log).toString('ascii') : ''}`);
}

function hasSquare(left) {
    const {width, height, rgba} = renderI80386VgaFrame(machine) || {};
    if (width !== 320 || height !== 240) return false;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const offset = (y * width + x) * 4;
            const green = rgba[offset] === 0 && rgba[offset + 1] === 255 && rgba[offset + 2] === 0;
            const expected = x >= left && x < left + 32 && y >= 32 && y < 64;
            if (green !== expected) return false;
        }
    }
    return true;
}

waitFor(() => prompt.test(screen()), 'FreeDOS command prompt');
assert.deepEqual(terminal.type('runjs\n'), []);
waitFor(() => hasSquare(88), 'edited sketch did not draw the initial VGA square', 1_200);
assert.equal(readFile(adapter.captureFloppy(), 'FRAME.BMP'), null, 'the sketch saves after input');
console.log('DOjS rendered the edited 32 × 32 square in the 320 × 240 VGA frame.');

terminal.tap(0x39); // Space
waitFor(() => hasSquare(144), 'Space did not move the VGA square');
waitFor(() => {
    const fdc = machine.chips.fdc1;
    const bytes = readFile(fdc.drives[0].image, 'FRAME.BMP');
    if (!bytes || bytes.length < 54) return false;
    const bmp = Buffer.from(bytes);
    return bmp.readUInt32LE(10) + 320 * 240 === bmp.length;
}, 'DOjS did not finish writing FRAME.BMP');

terminal.tap(0x01); // Escape
waitFor(() => prompt.test(screen()), 'DOjS did not return to DOS');
const exported = adapter.captureFloppy();
const bmp = Buffer.from(readFile(exported, 'FRAME.BMP'));
assert.equal(bmp.toString('ascii', 0, 2), 'BM');
assert.equal(bmp.readUInt32LE(14), 40);
assert.equal(bmp.readInt32LE(18), 320);
assert.equal(bmp.readInt32LE(22), 240);
assert.equal(bmp.readUInt16LE(28), 8);
assert.equal(bmp.readUInt32LE(30), 0);
const offset = bmp.readUInt32LE(10);
assert.ok(offset >= 54 + 11 * 4, 'bitmap contains the square palette entry');
assert.equal(bmp.length, offset + 320 * 240);
for (let y = 0; y < 240; y++) {
    for (let x = 0; x < 320; x++) {
        const expected = x >= 144 && x < 176 && y >= 32 && y < 64 ? 10 : 0;
        assert.equal(bmp[offset + (239 - y) * 320 + x], expected, `BMP index at (${x}, ${y})`);
    }
}
assert.deepEqual(Buffer.from(readFile(exported, 'SKETCH.JS')), sketch);
assert.equal(readFile(floppy, 'FRAME.BMP'), null, 'the imported floppy remains unchanged');
console.log('Space moved the square and saved its pixels. Escape returned to DOS with the source and BMP on the floppy.');
