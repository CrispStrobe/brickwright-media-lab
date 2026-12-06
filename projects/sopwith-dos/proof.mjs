// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const json = url => JSON.parse(readFileSync(url));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const manifest = json(new URL('brickwright-media.json', import.meta.url));
const archiveFile = fileURLToPath(new URL(manifest.proofInputs[0], import.meta.url));
const archive = readFileSync(archiveFile);
assert.equal(archive.length, manifest.archive.bytes, 'Sopwith archive size');
assert.equal(digest(archive), manifest.archive.sha256, 'Sopwith archive SHA-256');
const member = name => execFileSync('unzip', ['-p', archiveFile, name]);
const game = member(manifest.archive.exe);
assert.equal(digest(game), manifest.archive.exeSha256, 'SWAUTH.EXE');
const notice = member(manifest.archive.notice);
assert.match(notice.toString('latin1'), /GNU General Public License/);

const shared = new URL('../dos-guest-media/', import.meta.url);
const floppy = json(new URL('brickwright-at.json', shared)).slots.floppy;
assert.deepEqual(floppy.geometry, manifest.run.floppyGeometry);
const pristine = readFileSync(new URL(floppy.url, shared));
assert.equal(digest(pristine), floppy.sha256, floppy.url);

const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const load = name => import(pathToFileURL(resolve(board, name)));
const {buildBios} = await load('scripts/build-bios.mjs');
const {runI8086FloppyBundle} = await load('src/machine-media-i8086.js');
const {createI8086DebugTarget} = await load('src/i8086-debug.js');
const {InteractiveConsole, charToScancode} = await load('src/interactive-console.js');
const {injectFile} = await load('src/dos-fat-inject.js');

const disk = injectFile(injectFile(Uint8Array.from(pristine), 'SWAUTH.EXE', game), 'COPYING.HTM', notice);

const {machine} = runI8086FloppyBundle({
    machine: manifest.machine, machineConfig: manifest.run.machineConfig,
    slots: {floppy: floppy.url}, floppy: {geometry: floppy.geometry}
}, {[floppy.url]: disk}, {romBytes: buildBios().bytes});
const terminal = new InteractiveConsole(machine);
const target = createI8086DebugTarget({machine});
const isFlight = frame => frame?.width === 320 && frame.height === 200;
const screen = () => terminal.screen().match(/.{80}/g).map(row => row.trimEnd()).join('\n').trimEnd();

function waitForFrame(test, context, maxSteps) {
    for (let steps = 0; steps < maxSteps; steps += 60_000) {
        const frame = target.video();
        if (isFlight(frame) && test(frame)) return frame;
        terminal.spin(60_000);
    }
    const last = target.video();
    const text = isFlight(last) ? '' : screen();
    assert.fail(`${context} (video ${last?.width} × ${last?.height})\n${text}`);
}

function planeVisible({rgba}, airborne) {
    // The novice camera keeps the player's plane near the horizontal centre.
    let top = 135, bottom = 0, coloured = 0;
    for (let y = 50; y < 135; y++) {
        for (let x = 150; x < 170; x++) {
            const offset = (y * 320 + x) * 4;
            const r = rgba[offset], g = rgba[offset + 1], b = rgba[offset + 2];
            if (Math.max(r, g, b) - Math.min(r, g, b) < 65) continue;
            top = Math.min(top, y);
            bottom = y;
            coloured++;
        }
    }
    const minimap = rgba[(181 * 320 + 250) * 4];
    return minimap > 160 && coloured > 30 && bottom - top < 17 && (airborne ? bottom < 118 : top >= 124);
}

function terrain({rgba}) {
    // Rows below the initial runway, well left of the player and minimap.
    const rows = [];
    for (let y = 135; y < 179; y++) {
        const start = y * 320 * 4;
        rows.push(Buffer.from(rgba.subarray(start, start + 145 * 4)));
    }
    return Buffer.concat(rows);
}

function hold(key, operation) {
    const [code] = charToScancode(key);
    assert.equal(target.keyIn(code), true, `press ${key}`);
    try {
        return operation();
    } finally {
        assert.equal(target.keyIn(code | 0x80), true, `release ${key}`);
        terminal.spin(30_000);
    }
}

try {
    for (let tries = 0; tries < 200 && !screen().endsWith('A:\\>'); tries++) terminal.spin(100_000);
    assert.ok(screen().endsWith('A:\\>'), screen());
    for (const command of manifest.run.startup) {
        assert.deepEqual(terminal.type(`${command.toLowerCase()}\n`), []);
    }
    const runway = waitForFrame(frame => planeVisible(frame, false), 'novice plane on runway', 25_000_000);
    const baseline = terrain(runway);
    terminal.spin(180_000);
    assert.deepEqual(terrain(target.video()), baseline, 'terrain is stationary at idle throttle');
    hold('x', () => waitForFrame(frame => !terrain(frame).equals(baseline), 'throttle scrolls the terrain', 4_000_000));
    hold(',', () => waitForFrame(frame => planeVisible(frame, true), 'pitch lifts the plane', 8_000_000));
    console.log('FreeDOS XT launched Sopwith in 320×200 CGA. X moved the terrain and comma lifted the plane.');
} finally {
    target.destroy?.();
}
