// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const json = url => JSON.parse(readFileSync(url));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
function verified(url, sha256) {
    const data = readFileSync(url);
    assert.equal(digest(data), sha256, url.pathname);
    return data;
}

const manifest = json(new URL('brickwright-media.json', import.meta.url));
const archive = new URL('OPENGEM7-RC3.zip', import.meta.url);
verified(archive, manifest.archive.sha256);
const notice = verified(new URL('LICENSE.TXT', import.meta.url), manifest.licenseNotice.sha256);
const member = name => execFileSync('unzip', ['-p', fileURLToPath(archive), `OPENGEM/${name}`]);
assert.deepEqual(member('LICENSE.TXT'), notice);

const shared = new URL('../dos-guest-media/', import.meta.url);
const boot = json(new URL('brickwright-at.json', shared));
const floppy = boot.slots.floppy;
const pristine = verified(new URL(floppy.url, shared), floppy.sha256);

const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const load = name => import(pathToFileURL(resolve(board, name)));
const {createI80386Adapter} = await load('src/i80386-adapter.js');
const {applyMedia} = await load('src/machine-media.js');
const {injectFile, readFile} = await load('src/dos-fat-inject.js');
const {InteractiveConsole} = await load('src/interactive-console.js');
const {renderI80386VgaFrame} = await load('src/experimental/i80386-vga-frame.js');

let disk = Uint8Array.from(pristine);
for (const name of ['CTMOUSE.EXE', 'SDPSC9.VGA', 'GEMVDI.EXE', 'GEM.EXE', 'GEM.RSC', 'GEM.CFG', 'GEMSET.RSC',
    'DESKTOP.APP', 'DESKTOP.RSC', 'DESKTOP.INF', 'DESKTOP.DFN', 'DESKTOP.FMT', 'DESKHI.ICN', 'DESKLO.ICN']) {
    let bytes = member(`GEMAPPS/GEMSYS/${name}`);
    if (name === 'CTMOUSE.EXE') {
        assert.equal(digest(bytes), manifest.components.find(item => item.name.startsWith('CuteMouse')).fileSha256);
    }
    if (name === 'DESKTOP.INF') {
        const original = bytes.toString('latin1');
        const updated = original.replace('C:\\GEMAPPS\\HELPZONE\\', 'A:\\');
        assert.notEqual(updated, original, 'point the startup desktop window at the floppy');
        bytes = Buffer.from(updated, 'latin1');
    }
    disk = injectFile(disk, name, bytes);
}
for (const name of ['LICENSE.TXT', 'SOURCE.TXT', 'README.TXT']) disk = injectFile(disk, name, member(name));

const adapter = createI80386Adapter({profile: boot.machineConfig});
const {machine} = adapter;
const bios = readFileSync(resolve(board, 'roms/free-at-bios/BIOS-bochs-legacy'));
const vga = readFileSync(resolve(board, 'roms/free-at-bios/vgabios-lgpl.bin'));
const {applied, errors} = applyMedia({kind: boot.machine, adapter, machine},
    {bios, floppy: disk, 'vga-rom': vga});
assert.deepEqual(errors, []);
assert.deepEqual(applied.toSorted(), ['bios', 'floppy', 'vga-rom']);
machine.reset();

const terminal = new InteractiveConsole({
    step: () => machine.step(),
    keyIn: code => adapter.keyIn(code),
    mem: {subarray: (start, end) => Uint8Array.from({length: end - start}, (_, i) => machine._read386(start + i))}
}, {perKeySteps: 25_000});
const screen = () => terminal.screen().match(/.{80}/g).map(row => row.trimEnd()).join('\n').trimEnd();
const frame = () => renderI80386VgaFrame(machine);
const tick = (ms = 100) => adapter.advanceNs(ms * 1_000_000);
const desktopMode = video => video?.width === 640 && video.height === 480;
function waitFor(test, label, attempts = 150) {
    for (let at = 0; at < attempts; at++) {
        const result = test();
        if (result) return result;
        tick();
    }
    const video = frame();
    assert.fail(`${label} (video ${video?.width} × ${video?.height})${desktopMode(video) ? '' : `:\n${screen()}`}`);
}

function ink(video, x, y, width, height) {
    let count = 0;
    for (let row = y; row < y + height; row++) {
        for (let col = x; col < x + width; col++) {
            const offset = (row * video.width + col) * 4;
            if (video.rgba[offset] < 80 && video.rgba[offset + 1] < 80 && video.rgba[offset + 2] < 80) count++;
        }
    }
    return count;
}

function desktop() {
    const video = frame();
    if (!desktopMode(video)) return false;
    const menuCaptions = ink(video, 10, 0, 172, 16);
    const floppyIcon = ink(video, 552, 26, 79, 33);
    const rootDirectory = ink(video, 45, 355, 480, 76);
    const dropdown = ink(video, 20, 21, 290, 95);
    return menuCaptions >= 110 && menuCaptions < 1500 && floppyIcon >= 90 && floppyIcon < 900 &&
        rootDirectory > 350 && dropdown < 50 && video;
}

function move(dx, dy) {
    assert.equal(adapter.mouseIn({dx, dy}), true);
    tick(150);
}

function changes(before, after) {
    let count = 0;
    for (let at = 0; at < before.length; at += 4) {
        if (before[at] !== after[at] || before[at + 1] !== after[at + 1] || before[at + 2] !== after[at + 2]) count++;
    }
    return count;
}

waitFor(() => screen().endsWith('A:\\>'), 'FreeDOS command prompt', 450);
for (const command of manifest.run.cmd) {
    assert.deepEqual(terminal.type(`${command.toLowerCase()}\n`), []);
    if (command.startsWith('CTMOUSE')) {
        waitFor(() => screen().endsWith('A:\\>') && /PS\/2/i.test(screen()), 'CuteMouse PS/2 startup');
    }
}
waitFor(desktop, '640 × 480 desktop with the A: window', 750);
let lastFrame = Buffer.from(frame().rgba);
tick(700);
const initial = waitFor(() => {
    const current = Buffer.from(frame().rgba);
    const stable = current.equals(lastFrame);
    lastFrame = current;
    return stable && current;
}, 'desktop finished drawing');
move(32, 24);
const forward = Buffer.from(frame().rgba);
const moved = changes(initial, forward);
assert.ok(moved >= 6 && moved <= 800, `PS/2 pointer moved ${moved} pixels`);
move(-32, -24);
assert.deepEqual(Buffer.from(frame().rgba), initial, 'reversing the relative motion restored the desktop');

for (let i = 0; i < 10; i++) move(-96, 0);
// CuteMouse translates the relative packet to three desktop pixels per X unit here.
move(12, 0);
assert.ok(ink(frame(), 20, 21, 290, 95) < 70, 'menu remains closed below the menu bar');
for (let i = 0; i < 12 && ink(frame(), 20, 21, 290, 95) <= 400; i++) move(0, -48);
assert.ok(ink(frame(), 20, 21, 290, 95) > 400, 'PS/2 pointer opened a desktop menu');

const retained = adapter.captureFloppy();
assert.match(Buffer.from(readFile(retained, 'DESKTOP.INF')).toString('latin1'), / A:\\\*\.\*@/);
assert.deepEqual(Buffer.from(readFile(retained, 'LICENSE.TXT')), notice);
console.log('OpenGEM opened the 640 × 480 A: desktop and a guest menu using the PS/2 pointer.');
