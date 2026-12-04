// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const board = resolve(process.env.BW_BOARD_DIR ||
    fileURLToPath(new URL('../../../bw-board', import.meta.url)));
const load = path => import(pathToFileURL(resolve(board, path)));
const {createI80386Adapter} = await load('src/i80386-adapter.js');
const {renderI80386VgaFrame} = await load('src/experimental/i80386-vga-frame.js');
const {charToScancode} = await load('src/interactive-console.js');
const manifest = JSON.parse(readFileSync(new URL('brickwright-media.json', import.meta.url)));
const disk = readFileSync(new URL(manifest.slots.floppy, import.meta.url));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
assert.equal(sha256(disk), manifest.floppy.sha256);
const bios = readFileSync(resolve(board, 'roms/free-at-bios/BIOS-bochs-legacy'));
const vga = readFileSync(resolve(board, 'roms/free-at-bios/vgabios-lgpl.bin'));

function boot(image) {
    const target = createI80386Adapter({profile: manifest.machineConfig});
    target.loadBiosRom(new Uint8Array(bios));
    target.loadRom(new Uint8Array(vga), 0xc0000);
    target.attachFloppyImage(new Uint8Array(image));
    target.attachBoard();
    return target;
}

function screen(target) {
    const characters = String.fromCharCode(...Array.from({length: 80 * 25}, (_, index) =>
        target.machine._read386(0xb8000 + index * 2)));
    return characters.replace(/[^ -~]/g, ' ').match(/.{80}/g).map(line => line.trim()).join('\n');
}

function waitFor(target, description, predicate) {
    for (let frame = 0; frame < 500; frame++) {
        if (predicate()) return;
        target.advanceNs(30_000_000);
    }
    assert.fail(description + ' did not appear in 15 seconds of emulated time\n' + screen(target));
}

function key(target, scancode) {
    assert.ok(target.keyIn(scancode));
    target.advanceNs(50_000_000);
    assert.ok(target.keyIn(scancode | 0x80));
    target.advanceNs(50_000_000);
}

function enter(target, text) {
    for (const char of text + '\n') {
        const [scancode, shift] = charToScancode(char);
        assert.equal(shift, false, 'The fixture uses unshifted characters');
        key(target, scancode);
    }
}

function openShell(target) {
    waitFor(target, 'MikeOS welcome', () => screen(target).includes('Thanks for trying out MikeOS!'));
    // Select Cancel in the welcome dialog to enter the command line.
    key(target, 0x4d);
    key(target, 0x1c);
    waitFor(target, 'MikeOS shell', () => /^>$/m.test(screen(target)));
}
function checkSize(target, filename) {
    // Use a fresh shell before querying so an older 179 cannot satisfy this check.
    enter(target, 'size ' + filename);
    waitFor(target, filename + ' size', () => /Size \(in bytes\) is: 179[\s\S]*\n>\s*$/.test(screen(target)));
}

const target = boot(disk);
openShell(target);
console.log('MikeOS reached the command line.');
checkSize(target, 'lines.bin');
console.log('MikeOS reported the 179-byte LINES.BIN demo.');
enter(target, 'lines');
waitFor(target, '320 × 200 LINES demo', () => {
    const frame = renderI80386VgaFrame(target.machine);
    return frame?.width === 320 && frame.height === 200 &&
        frame.rgba.some((value, index) => index % 4 !== 3 && value > 50);
});
console.log('MikeOS rendered the LINES demo at 320 × 200.');
key(target, 0x01);
openShell(target);
enter(target, 'copy lines.bin saved.bin');
waitFor(target, 'a successful floppy write', () => /File copied successfully[\s\S]*\n>\s*$/.test(screen(target)));
const saved = target.captureFloppy();
assert.equal(saved.length, disk.length);
assert.notEqual(sha256(saved), manifest.floppy.sha256);
assert.equal(sha256(disk), manifest.floppy.sha256, 'The publisher image is unchanged');
const reopened = boot(saved);
openShell(reopened);
checkSize(reopened, 'saved.bin');
console.log('MikeOS reached its shell, rendered LINES, rebooted, and read SAVED.BIN from the reopened floppy.');
