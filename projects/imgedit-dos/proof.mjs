// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const asset = name => readFileSync(new URL(name, import.meta.url));
const json = name => JSON.parse(asset(name));
const shared = '../dos-guest-media/';
function verifyAsset(name, sha256) {
    const bytes = asset(name);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, name);
    return bytes;
}
function member(archive, name) {
    return execFileSync('unzip', ['-p', fileURLToPath(new URL(archive, import.meta.url)), name]);
}

const manifest = json(shared + 'brickwright-at.json');
const {url, sha256} = manifest.slots.floppy;
const pristine = verifyAsset(shared + url, sha256);
verifyAsset('imgedit.zip', '5bde6fa30f2922f0b7a31c946839f502f5234815584e376f6b5af0c9c026f9a3');
verifyAsset(shared + 'cutemouse.zip', json(shared + 'artifacts.json')['cutemouse.zip'].sha256);
const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const load = name => import(pathToFileURL(resolve(board, name)));
const {createI80386Adapter} = await load('src/i80386-adapter.js');
const {renderI80386VgaFrame} = await load('src/experimental/i80386-vga-frame.js');
const {applyMedia} = await load('src/machine-media.js');
const {injectFile, readFile} = await load('src/dos-fat-inject.js');
const {InteractiveConsole} = await load('src/interactive-console.js');
const bios = readFileSync(resolve(board, 'roms/free-at-bios/BIOS-bochs-legacy'));
const vga = readFileSync(resolve(board, 'roms/free-at-bios/vgabios-lgpl.bin'));

function starterBitmap() {
    // Match the lesson's 24 × 24 indexed bitmap and VGA palette.
    const bytes = Buffer.alloc(62 + 24 * 24);
    bytes.write('BM');
    for (const [offset, value] of [[2, bytes.length], [10, 62], [14, 40], [18, 24], [22, 24],
        [34, 24 * 24], [46, 2]]) bytes.writeUInt32LE(value, offset);
    bytes.writeUInt16LE(1, 26);
    bytes.writeUInt16LE(8, 28);
    bytes.fill(128, 58, 61);
    for (let i = 8; i <= 14; i++) {
        bytes[62 + 12 * 24 + i] = 1;
        bytes[62 + (23 - i) * 24 + 11] = 1;
    }
    return bytes;
}

function readRle8(data) {
    const indices = new Uint8Array(24 * 24);
    let x = 0;
    let y = 0;
    for (let cursor = 0; cursor + 1 < data.length;) {
        const count = data[cursor++];
        const value = data[cursor++];
        if (!count && value === 1) return indices;
        if (!count && value === 0) {
            x = 0;
            y++;
        } else if (!count && value === 2) {
            assert.ok(cursor + 2 <= data.length, 'complete RLE8 delta');
            x += data[cursor++];
            y += data[cursor++];
        } else {
            const length = count || value;
            assert.ok(y < 24 && x + length <= 24, 'RLE8 run fits the bitmap');
            const start = y * 24 + x;
            if (count) {
                indices.fill(value, start, start + length);
            } else {
                const end = cursor + length + (length & 1);
                assert.ok(end <= data.length, 'complete RLE8 literal run');
                indices.set(data.subarray(cursor, cursor + length), start);
                cursor = end;
            }
            x += length;
        }
    }
    assert.fail('missing RLE8 end-of-bitmap marker');
}

function readBitmap(bytes) {
    const bmp = Buffer.from(bytes);
    assert.ok(bmp.length >= 54, 'bitmap has a complete Windows header');
    assert.equal(bmp.toString('ascii', 0, 2), 'BM');
    assert.equal(bmp.readUInt32LE(14), 40);
    assert.equal(bmp.readInt32LE(18), 24);
    assert.equal(bmp.readInt32LE(22), 24);
    assert.equal(bmp.readUInt16LE(26), 1);
    assert.equal(bmp.readUInt16LE(28), 8);
    const compression = bmp.readUInt32LE(30);
    assert.ok(compression === 0 || compression === 1, 'bitmap uses RGB or RLE8 encoding');
    const offset = bmp.readUInt32LE(10);
    assert.ok(offset >= 54 && offset < bmp.length, 'pixel data follows the bitmap header');
    const data = bmp.subarray(offset);
    const indices = compression === 1 ? readRle8(data) : data.subarray(0, 24 * 24);
    assert.equal(indices.length, 24 * 24, 'bitmap stores all 24 rows');
    return Array.from(indices, index => {
        const color = 54 + index * 4;
        assert.ok(color + 4 <= offset, 'palette entry precedes the pixels');
        return bmp.subarray(color, color + 3).toString('hex');
    });
}

function boot(floppy) {
    const adapter = createI80386Adapter({profile: manifest.machineConfig});
    const {machine} = adapter;
    const {applied, errors} = applyMedia({kind: manifest.machine, adapter, machine},
        {bios, floppy, 'vga-rom': vga});
    assert.deepEqual(errors, []);
    assert.deepEqual(applied.toSorted(), ['bios', 'floppy', 'vga-rom']);
    machine.reset();

    function spin(count) {
        for (let i = 0; i < count; i++) machine.step();
    }
    function preview() {
        const {width, height, rgba} = renderI80386VgaFrame(machine) || {};
        if (width !== 320 || height !== 200) return null;
        let gray = 0;
        let white = 0;
        for (let y = 77; y < 101; y++) {
            for (let x = 227; x < 251; x++) {
                const offset = (y * width + x) * 4;
                const red = rgba[offset];
                if (red === rgba[offset + 1] && red === rgba[offset + 2]) {
                    if (red > 8 && red < 240) gray++;
                    if (red > 240) white++;
                }
            }
        }
        return {gray, white};
    }
    function waitFor(predicate, message, attempts = 240) {
        for (let tries = 0; tries < attempts; tries++) {
            if (predicate()) return;
            spin(500_000);
        }
        const frame = renderI80386VgaFrame(machine);
        const text = terminal.screen().match(/.{80}/g).map(row => row.trimEnd()).filter(Boolean).join('\n');
        assert.fail(`${typeof message === 'function' ? message() : message} (video ${frame?.width} × ${frame?.height}, preview ${JSON.stringify(preview())})\n${text}`);
    }
    const terminal = new InteractiveConsole({
        step: () => machine.step(),
        keyIn: code => adapter.keyIn(code),
        mem: {subarray: (start, end) => Uint8Array.from({length: end - start},
            (_, i) => machine._read386(start + i))}
    }, {perKeySteps: 15_000});
    const atPrompt = () => terminal.screen().trimEnd().endsWith('A:\\>');
    waitFor(atPrompt, 'FreeDOS never reached the command prompt');
    assert.deepEqual(terminal.type('ctmouse /p\n'), []);
    waitFor(() => atPrompt() && /Installed at PS\/2 port/i.test(terminal.screen()), 'CuteMouse did not return to DOS');
    assert.deepEqual(terminal.type('imgedit dot.bmp\n'), []);
    return {
        waitPreview(white) {
            waitFor(() => {
                const visible = preview();
                return visible?.gray === 13 && visible.white === white;
            }, `ImgEdit never rendered the cross with ${white} white preview pixels`);
        },
        paint() {
            for (let i = 0; i < 12; i++) {
                assert.equal(adapter.mouseIn({dx: -3, dy: -2}), true);
                spin(25_000);
            }
            assert.equal(adapter.mouseIn({buttons: 1}), true);
            spin(500_000);
            assert.equal(adapter.mouseIn({buttons: 0}), true);
            spin(25_000);
        },
        save(original) {
            for (const code of [0x38, 0x1f, 0x9f, 0xb8]) {
                assert.equal(adapter.keyIn(code), true);
                spin(20_000);
            }
            let saved;
            let lastFileSize;
            waitFor(() => {
                const {fdc1: fdc} = machine.chips;
                if (fdc.phase !== 'command' || fdc.cmdBuf.length || fdc.exec) return false;
                const snapshot = adapter.captureFloppy();
                const file = Buffer.from(readFile(snapshot, 'DOT.BMP') ?? []);
                lastFileSize = file.length;
                if (file.length < 54 || file.equals(original)) return false;
                const pixelsOffset = file.readUInt32LE(10);
                const imageBytes = file.readUInt32LE(34);
                if (pixelsOffset < 54 || imageBytes === 0 || pixelsOffset + imageBytes > file.length) return false;
                saved = snapshot;
                return true;
            }, () => `Alt+S never completed the DOT.BMP save. Last idle file size ${lastFileSize}`, 50);
            return saved;
        }
    };
}

const original = starterBitmap();
let disk = Uint8Array.from(pristine);
for (const [name, bytes] of [
    ['IMGEDIT.EXE', member('imgedit.zip', 'BIN/IMGEDIT.EXE')],
    ['CTMOUSE.EXE', member(shared + 'cutemouse.zip', 'bin/ctmouse.exe')],
    ['CTMOUSE.TXT', member(shared + 'cutemouse.zip', 'source/ctmouse/copying')],
    ['DOT.BMP', original]
]) disk = injectFile(disk, name, bytes);

const guest = boot(disk);
guest.waitPreview(0);
guest.paint();
guest.waitPreview(1);
console.log('FreeDOS AT: PS/2 click changed one pixel in the guest preview.');
const saved = guest.save(original);
const before = readBitmap(original);
const after = readBitmap(readFile(saved, 'DOT.BMP'));
const changes = after.flatMap((color, i) => color === before[i] ? [] : [[before[i], color]]);
assert.deepEqual(changes, [['000000', 'fcfcfc']]);
assert.deepEqual(Buffer.from(readFile(disk, 'DOT.BMP')), original);
console.log('FreeDOS AT: saved BMP contains exactly one changed pixel.');
boot(saved).waitPreview(1);
console.log('FreeDOS AT: painted one pixel through PS/2, saved via Alt+S and reopened the edited floppy.');
