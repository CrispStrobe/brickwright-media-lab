// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const json = url => JSON.parse(readFileSync(url));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
function checked(url, {bytes, sha256}) {
    const data = readFileSync(url);
    if (bytes !== undefined) assert.equal(data.length, bytes, url.pathname);
    assert.equal(digest(data), sha256, url.pathname);
    return data;
}
const manifest = json(new URL('brickwright-media.json', import.meta.url));
const gameUrl = new URL('sudoku86.zip', import.meta.url);
checked(gameUrl, manifest.archive);
const shared = new URL('../dos-guest-media/', import.meta.url);
const mouseUrl = new URL('cutemouse.zip', shared);
checked(mouseUrl, json(new URL('artifacts.json', shared))['cutemouse.zip']);
const member = (url, name) => execFileSync('unzip', ['-p', fileURLToPath(url), name]);
const mouse = member(mouseUrl, 'bin/ctmouse.exe');
assert.equal(digest(mouse), manifest.mouseDriver.sha256);
const boot = json(new URL('brickwright-at.json', shared));
const floppy = boot.slots.floppy;

const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const load = name => import(pathToFileURL(resolve(board, name)));
const {createI80386Adapter} = await load('src/i80386-adapter.js');
const {applyMedia} = await load('src/machine-media.js');
const {injectFile, readFile} = await load('src/dos-fat-inject.js');
const {InteractiveConsole} = await load('src/interactive-console.js');
const {renderI80386VgaFrame} = await load('src/experimental/i80386-vga-frame.js');

let disk = Uint8Array.from(checked(new URL(floppy.url, shared), floppy));
for (const name of ['sudoku86.exe', 'sudoku86.dat', 'sudoku86.lev', 'readme.txt', 'history.txt']) {
    disk = injectFile(disk, name.toUpperCase(), member(gameUrl, `games/sudoku86/${name}`));
}
disk = injectFile(disk, 'CTMOUSE.EXE', mouse);
disk = injectFile(disk, 'CTMOUSE.LIC', member(mouseUrl, 'source/ctmouse/copying'));
const bios = readFileSync(resolve(board, 'roms/free-at-bios/BIOS-bochs-legacy'));
const vga = readFileSync(resolve(board, 'roms/free-at-bios/vgabios-lgpl.bin'));

const saveName = 'SUDOKU86.SAV';
const cellLeft = col => 90 + col * 21 + Math.floor(col / 3);
const cellTop = row => 17 + row * 18 + Math.floor(row / 3);
function ink(frame, index) {
    if (frame?.width !== 320 || frame.height !== 200) return -1;
    const left = cellLeft(index % 9) + 7;
    const top = cellTop(Math.floor(index / 9)) + 3;
    let count = 0;
    for (let y = top; y < top + 13; y++) {
        for (let x = left; x < left + 9; x++) {
            const offset = (y * 320 + x) * 4;
            if (frame.rgba[offset] < 100 && frame.rgba[offset + 1] < 100 && frame.rgba[offset + 2] < 100) count++;
        }
    }
    return count;
}
const filled = count => count >= 40 && count < 100;
const gridInk = frame => Array.from({length: 81}, (_, index) => ink(frame, index));

function start(diskImage) {
    const adapter = createI80386Adapter({profile: manifest.run.machineConfig});
    const {machine} = adapter;
    const {applied, errors} = applyMedia({kind: boot.machine, adapter, machine},
        {bios, floppy: diskImage, 'vga-rom': vga});
    assert.deepEqual(errors, []);
    assert.deepEqual(applied.toSorted(), ['bios', 'floppy', 'vga-rom']);
    machine.reset();

    const terminal = new InteractiveConsole({
        step: () => machine.step(),
        keyIn: code => adapter.keyIn(code),
        mem: {subarray: (start, end) => Uint8Array.from({length: end - start}, (_, i) => machine._read386(start + i))}
    }, {perKeySteps: 25_000});
    const tick = (ms = 100) => adapter.advanceNs(ms * 1_000_000);
    const frame = () => renderI80386VgaFrame(machine);
    const screen = () => terminal.screen().match(/.{80}/g).map(row => row.trimEnd()).join('\n').trimEnd();
    function waitFor(test, label, attempts = 150) {
        for (let at = 0; at < attempts; at++) {
            const value = test();
            if (value) return value;
            tick();
        }
        const {width, height} = frame() ?? {};
        assert.fail(`${label} (video ${width} × ${height}):\n${width === 320 ? '' : screen()}`);
    }
    function send(line) {
        assert.deepEqual(terminal.type(`${line.toLowerCase()}\n`), []);
    }
    function key(code) {
        assert.equal(adapter.keyIn(code), true);
        tick(180);
        assert.equal(adapter.keyIn(code | 0x80), true);
        tick(180);
    }
    function mouse(event) {
        assert.equal(adapter.mouseIn(event), true);
        tick(120);
    }

    waitFor(() => screen().endsWith('A:\\>'), 'FreeDOS command prompt', 450);
    send(manifest.run.startup[0]);
    waitFor(() => screen().endsWith('A:\\>') && /PS\/2/i.test(screen()), 'CuteMouse PS/2 startup');
    send(manifest.run.startup[1]);
    waitFor(() => {
        const digits = gridInk(frame());
        return digits.filter(filled).length > 15 && digits.filter(value => value >= 0 && value < 20).length > 15;
    }, 'VGA puzzle grid', 450);

    return {frame, key, mouse, tick, waitFor, snapshot: () => adapter.captureFloppy()};
}

function parkMouse(guest) {
    for (let i = 0; i < 6; i++) guest.mouse({dx: -96, dy: -96});
}

function aimAtCell(guest, index, clean) {
    const targetX = cellLeft(index % 9) + 10;
    const targetY = cellTop(Math.floor(index / 9)) + 8;
    guest.mouse({dx: 36, dy: 28});
    const step = delta => Math.trunc(Math.max(-16, Math.min(16, delta / 2)));
    for (let i = 0; i < 45; i++) {
        const {rgba} = guest.frame();
        let x = 320, y = 200, maxX = 0, maxY = 0;
        for (let row = 0; row < 200; row++) {
            for (let col = 0; col < 320; col++) {
                if (row < 17 && col < 17) continue;
                const at = (row * 320 + col) * 4;
                if (rgba[at] === clean[at] && rgba[at + 1] === clean[at + 1] && rgba[at + 2] === clean[at + 2]) continue;
                x = Math.min(x, col);
                y = Math.min(y, row);
                maxX = Math.max(maxX, col);
                maxY = Math.max(maxY, row);
            }
        }
        assert.ok(x <= maxX && y <= maxY && maxX - x < 17 && maxY - y < 17,
            `PS/2 pointer bounds ${x},${y} to ${maxX},${maxY}`);
        if (Math.abs(x - targetX) <= 3 && Math.abs(y - targetY) <= 3) return;
        guest.mouse({dx: step(targetX - x), dy: step(targetY - y)});
    }
    assert.fail(`could not position the PS/2 mouse on puzzle cell ${index}`);
}

const first = start(disk.slice());
first.key(0x08); // 7
parkMouse(first);
const clean = Buffer.from(first.frame().rgba);
const candidates = [40, 31, 41, 49, 39, 32, 48, 30, 50];
const initial = gridInk(first.frame());
const selected = candidates.find(index => initial[index] >= 0 && initial[index] < 20);
assert.notEqual(selected, undefined, 'an editable cell near the centre');
aimAtCell(first, selected, clean);
first.mouse({buttons: 1});
first.mouse({buttons: 0});
parkMouse(first);
first.waitFor(() => filled(ink(first.frame(), selected)), 'the PS/2 click entered a digit');
const edited = gridInk(first.frame());
first.key(0x3f); // F5
const exported = first.waitFor(() => {
    const image = first.snapshot();
    return readFile(image, saveName)?.length === 163 && image;
}, 'F5 wrote the guest save file');
const saved = Buffer.from(readFile(exported, saveName));
assert.equal(saved[0], 7, 'keyboard selected 7');
assert.equal(saved.readUInt16BE(1 + 2 * selected) & 0x200f, 7, 'mouse entered 7 in the intended cell');
assert.equal(readFile(disk, saveName), null, 'input floppy is pristine');
console.log(`VGA and PS/2 entered 7 in cell ${selected}; F5 persisted it in FAT12.`);

const reopened = start(exported);
parkMouse(reopened);
assert.notDeepEqual(gridInk(reopened.frame()), edited, 'freshly started puzzle differs before F7');
reopened.key(0x41); // F7
reopened.waitFor(() => gridInk(reopened.frame()).every((count, index) => count === edited[index]),
    'F7 restored all 81 cells after cold boot');
console.log('A fresh FreeDOS boot loaded the saved puzzle from the exported floppy.');
