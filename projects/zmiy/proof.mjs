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
const file = fileURLToPath(new URL(manifest.proofInputs[0], import.meta.url));
const archive = readFileSync(file);
assert.equal(archive.length, manifest.archive.bytes, 'Zmiy archive size');
assert.equal(digest(archive), manifest.archive.sha256, 'Zmiy archive SHA-256');
const member = name => execFileSync('unzip', ['-p', file, name]);

const shared = new URL('../dos-guest-media/', import.meta.url);
const floppy = json(new URL('brickwright-media.json', shared)).slots.floppy;
const pristine = readFileSync(new URL(floppy.url, shared));
assert.equal(digest(pristine), floppy.sha256, floppy.url);

const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const load = name => import(pathToFileURL(resolve(board, name)));
const {buildBios} = await load('scripts/build-bios.mjs');
const {runI8086FloppyBundle} = await load('src/machine-media-i8086.js');
const {createI8086DebugTarget} = await load('src/i8086-debug.js');
const {InteractiveConsole} = await load('src/interactive-console.js');
const {injectFile} = await load('src/dos-fat-inject.js');

let disk = Uint8Array.from(pristine);
for (const name of [manifest.archive.exe, manifest.archive.notice, 'GAMES/ZMIY/HISTORY.TXT']) {
    disk = injectFile(disk, name.split('/').at(-1), member(name));
}
const {machine} = runI8086FloppyBundle({
    machine: manifest.machine, machineConfig: manifest.run.machineConfig,
    slots: {floppy: floppy.url}, floppy: {geometry: floppy.geometry}
}, {[floppy.url]: disk}, {romBytes: buildBios().bytes});
const terminal = new InteractiveConsole(machine, {perKeySteps: 30_000});
const target = createI8086DebugTarget({machine});
const screen = () => terminal.screen().match(/.{80}/g).map(row => row.trimEnd()).join('\n').trimEnd();
const cga = video => video?.width === 720 && video.height === 400;

function waitFor(test, label, attempts = 200) {
    for (let at = 0; at < attempts; at++) {
        const result = test();
        if (result) return result;
        terminal.spin(30_000);
    }
    assert.fail(`${label}:\n${screen()}`);
}

function snake(video = target.video()) {
    if (!cga(video)) return [];
    const cells = [];
    for (let y = 2; y < 22; y++) {
        for (let x = 2; x < 78; x++) {
            const offset = ((y * 16 + 8) * video.width + x * 9 + 4) * 4;
            const r = video.rgba[offset], g = video.rgba[offset + 1], b = video.rgba[offset + 2];
            if (r > 120 && g > 40 && b < 110) cells.push({x, y});
        }
    }
    return cells;
}

function paused(video = target.video()) {
    if (!cga(video)) return false;
    let light = 0;
    for (let y = 110; y < 195; y++) {
        for (let x = 245; x < 475; x++) {
            const offset = (y * video.width + x) * 4;
            if (video.rgba[offset] > 120 && video.rgba[offset + 1] > 120 && video.rgba[offset + 2] > 120) light++;
        }
    }
    return light > 500;
}

function send(line) {
    assert.deepEqual(terminal.type(`${line}\n`), []);
}

try {
    waitFor(() => screen().endsWith('A:\\>'), 'FreeDOS command prompt', 650);
    send(manifest.run.cmd.toLowerCase());
    const starting = waitFor(() => {
        const cells = snake();
        return cells.length >= 3 && cells;
    }, 'snake on the CGA screen');
    const beforeTurn = Math.max(...starting.map(cell => cell.y));
    terminal.tap(0x50); // XT cursor-down
    waitFor(() => {
        const cells = snake();
        return cells.length >= 3 && cells.some(cell => cell.y > beforeTurn);
    }, 'Down moved the snake into a lower row');

    assert.deepEqual(terminal.type('p'), []);
    waitFor(() => paused(), 'P displayed the pause overlay');
    const halted = snake();
    terminal.spin(1_200_000);
    assert.ok(paused(), 'pause survives additional guest time');
    assert.deepEqual(snake(), halted, 'snake did not move while paused');
    terminal.tap(0x1c); // Enter
    waitFor(() => !paused(), 'Enter dismissed pause');
    const beforeResume = JSON.stringify(snake());
    waitFor(() => {
        const cells = snake();
        return cells.length >= 3 && JSON.stringify(cells) !== beforeResume;
    }, 'movement resumed');

    terminal.tap(0x01); // Escape
    waitFor(() => /Zmiy v0\.85\.2/i.test(screen()) && screen().endsWith('A:\\>'), 'Escape returned to FreeCOM');
    send('echo BW-DOS-READY');
    waitFor(() => /^BW-DOS-READY\s*$/m.test(screen()), 'FreeCOM accepted another command');
    console.log('Zmiy steered, paused without moving, resumed, and returned to FreeCOM on the PC/XT.');
} finally {
    target.destroy?.();
}
