// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {createHash, randomUUID} from 'node:crypto';
import {readFile, rename, rm, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const [argument, ...extra] = process.argv.slice(2);
assert.equal(extra.length, 0, 'Usage: node projects/floppybird/proof.mjs [floppybird.img | --fetch-only]');
const manifest = JSON.parse(await readFile(new URL('brickwright-media.json', import.meta.url), 'utf8'));
const floppy = manifest.slots.floppy;
const cachedImage = new URL(floppy.file, import.meta.url);
const fetchOnly = argument === '--fetch-only';

async function readOrFetchImage() {
    if (argument && !fetchOnly) return readFile(argument);
    try {
        return await readFile(cachedImage);
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }
    const response = await fetch(floppy.url, {redirect: 'error', signal: AbortSignal.timeout(30_000)});
    assert.ok(response.ok, 'publisher HTTP status ' + response.status);
    const length = response.headers.get('content-length');
    if (length !== null) assert.equal(length, String(floppy.bytes), 'publisher floppy length');
    return new Uint8Array(await response.arrayBuffer());
}

const bytes = new Uint8Array(await readOrFetchImage());
assert.equal(bytes.length, floppy.bytes, 'floppy length');
assert.equal(createHash('sha256').update(bytes).digest('hex'), floppy.sha256, 'floppy SHA-256');

if (fetchOnly) {
    const temporary = new URL(`${floppy.file}.${randomUUID()}.part`, import.meta.url);
    try {
        await writeFile(temporary, bytes, {flag: 'wx'});
        await rename(temporary, cachedImage);
    } finally {
        await rm(temporary, {force: true});
    }
    process.exit(0);
}

const board = resolve(process.env.BW_BOARD_DIR || fileURLToPath(new URL('../../../bw-board', import.meta.url)));
const load = path => import(pathToFileURL(join(board, path)));
const {createI80386Adapter} = await load('src/i80386-adapter.js');
const {renderI80386VgaFrame} = await load('src/experimental/i80386-vga-frame.js');
const target = createI80386Adapter({profile: manifest.machineConfig});
target.loadBiosRom(new Uint8Array(await readFile(join(board, 'roms/free-at-bios/BIOS-bochs-legacy'))));
target.loadRom(new Uint8Array(await readFile(join(board, 'roms/free-at-bios/vgabios-lgpl.bin'))), 0xc0000);
target.attachFloppyImage(bytes, floppy.geometry);
target.attachBoard();

function frame() {
    const video = renderI80386VgaFrame(target.machine);
    if (video?.width !== 320 || video.height !== 200) return null;
    const colors = new Set();
    for (let offset = 0; offset < video.rgba.length; offset += 4) {
        colors.add(video.rgba[offset] * 65536 + video.rgba[offset + 1] * 256 + video.rgba[offset + 2]);
    }
    const pixel = (50 * video.width + 7) * 4;
    return {colors: colors.size, background: Array.from(video.rgba.subarray(pixel, pixel + 3))};
}

function waitFor(label, predicate) {
    for (let frameNumber = 0; frameNumber < 500; frameNumber++) {
        const current = frame();
        if (current && predicate(current)) return current;
        target.advanceNs(30_000_000);
    }
    assert.fail(label + ' did not appear in 15 seconds of emulated time');
}

function key(scancode) {
    assert.ok(target.keyIn(scancode));
    target.advanceNs(100_000_000);
    assert.ok(target.keyIn(scancode | 0x80));
}

const title = waitFor('320 × 200 title', video => video.colors === 18);
key(0x0e);
waitFor('Backspace palette change', video => video.colors === 18 &&
    video.background.some((value, channel) => value !== title.background[channel]));
key(0x39);
waitFor('first round', video => video.colors === 27);
waitFor('return to title after losing', video => video.colors === 18);
key(0x39);
waitFor('second round', video => video.colors === 27);
console.log('Verified publisher floppy, 320 × 200 VGA, palette change, gameplay and repeat launch on 386 AT.');
