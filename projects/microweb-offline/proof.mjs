// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {microWebCgaPack} from './cga-pack.mjs';

const asset = name => readFileSync(new URL(name, import.meta.url));
const json = name => JSON.parse(asset(name));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const {archive, cgaPackSha256} = json('brickwright-media.json');
const zip = asset(archive.file);
assert.equal(zip.length, archive.bytes, 'MicroWeb archive size');
assert.equal(sha256(zip), archive.sha256, 'MicroWeb archive SHA-256');
const executable = execFileSync('unzip', ['-p', fileURLToPath(new URL(archive.file, import.meta.url)), 'MICROWEB.EXE']);
assert.equal(sha256(executable), archive.executableSha256);
const shared = '../dos-guest-media/';
const floppy = json(shared + 'brickwright-at.json').slots.floppy;
const pristine = asset(shared + floppy.url);
assert.equal(sha256(pristine), floppy.sha256);

const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const load = name => import(pathToFileURL(resolve(board, name)));
const {buildBios} = await load('scripts/build-bios.mjs');
const {runI8086FloppyBundle} = await load('src/machine-media-i8086.js');
const {createI8086DebugTarget} = await load('src/i8086-debug.js');
const {InteractiveConsole} = await load('src/interactive-console.js');
const {injectFile} = await load('src/dos-fat-inject.js');
const {FUNSCII} = await load('src/funscii-font.js');
const romBytes = buildBios().bytes;
const cga = microWebCgaPack(FUNSCII);
assert.equal(sha256(cga), cgaPackSha256, 'generated CGA.DAT matches Brickwright');
const dosText = text => Buffer.from(text.replace(/\r?\n/g, '\r\n'), 'ascii');

function textPattern(text, scale, bold = false) {
    return Array.from({length: 8 * scale}, (_, y) => [...text].flatMap(char => {
        const bits = FUNSCII[char.charCodeAt(0) * 8 + Math.floor(y / scale)];
        const width = 8 * scale;
        const ink = x => x >= 0 && x < width && Boolean(bits & (1 << Math.floor(x / scale)));
        return Array.from({length: width + Number(bold)}, (_, x) =>
            ink(x) || (bold && (x % 8 !== 0 || x === 8) && ink(x - 1)));
    }));
}
const mapPattern = Array.from({length: 3}, () => Array.from({length: 48}, (_, x) =>
    x < 2 || x >= 46 || (x >= 6 && x < 15) || (x >= 21 && x < 27) || (x >= 33 && x < 42)));

function shows(frame, pattern, minY, maxY) {
    if (frame?.width !== 640 || frame.height !== 200) return false;
    for (let y = minY; y <= maxY; y++) {
        for (let x = 0; x <= 24; x++) {
            if (pattern.every((line, row) => line.every((ink, col) =>
                (frame.rgba[((y + row) * 640 + x + col) * 4] < 128) === ink))) return true;
        }
    }
    return false;
}

function boot(index) {
    let disk = Uint8Array.from(pristine);
    for (const [file, bytes] of [
        ['MICROWEB.EXE', executable], ['CGA.DAT', cga], ['INDEX.HTM', dosText(index)],
        ['MAP.HTM', dosText(asset('MAP.HTM').toString('ascii'))], ['MAP.GIF', asset('MAP.GIF')]
    ]) disk = injectFile(disk, file, bytes);
    const {machine} = runI8086FloppyBundle({
        machine: 'i8086', machineConfig: 'PCXT8086',
        slots: {floppy: floppy.url}, floppy: {geometry: floppy.geometry}
    }, {[floppy.url]: disk}, {romBytes});
    const target = createI8086DebugTarget({machine});
    const terminal = new InteractiveConsole(machine, {perKeySteps: 30_000});
    const prompt = /(?:^|\n)A:\\>$/i;
    const screen = () => terminal.screen().match(/.{80}/g).map(row => row.trimEnd()).join('\n').trimEnd();
    function waitFor(accept, label) {
        for (let tries = 0; tries < 200; tries++) {
            if (accept()) return;
            terminal.spin(100_000);
        }
        const frame = target.video();
        assert.fail(`${label} (video ${frame?.width} × ${frame?.height}):\n${screen()}`);
    }

    waitFor(() => prompt.test(screen()), 'FreeDOS XT prompt');
    assert.deepEqual(terminal.type('microweb -video=a -noxms -noems A:\\INDEX.HTM\n'), []);
    function pattern(pixels, label, minY = 22, maxY = 100) {
        waitFor(() => shows(target.video(), pixels, minY, maxY), label);
    }
    return {
        heading(text) {
            pattern(textPattern(text, 2, true), text);
        },
        findMap() {
            pattern(textPattern('Open the floppy map', 1).slice(0, 7), 'link to map', 30, 130);
            terminal.tap(0x0f);
            pattern(textPattern('file://A:/MAP.HTM', 1), 'map link target', 184, 192);
            terminal.tap(0x1c);
            this.heading('FLOPPY MAP');
            pattern(mapPattern, 'decoded GIF diagram', 35, 125);
        },
        returnToIndex(text) {
            pattern(textPattern('Back to the atlas', 1).slice(0, 7), 'return link', 50, 145);
            terminal.tap(0x0f);
            pattern(textPattern('file://A:/INDEX.HTM', 1), 'index link target', 184, 192);
            terminal.tap(0x1c);
            this.heading(text);
        },
        quit() {
            terminal.tap(0x01);
            waitFor(() => target.video()?.mode === 3 && prompt.test(screen()), 'returned to FreeDOS');
            target.destroy?.();
        }
    };
}

const index = asset('INDEX.HTM').toString('ascii');
const original = boot(index);
original.heading('OFFLINE ATLAS');
original.findMap();
original.returnToIndex('OFFLINE ATLAS');
original.quit();
console.log('MicroWeb rendered the local pages and GIF, followed both links and exited to DOS.');
const editedText = index.replace('OFFLINE ATLAS', 'EDITED ATLAS');
assert.notEqual(editedText, index);
const edited = boot(editedText);
edited.heading('EDITED ATLAS');
edited.findMap();
edited.returnToIndex('EDITED ATLAS');
edited.quit();
console.log('A fresh XT boot displayed the edited HTML and preserved both local links.');
