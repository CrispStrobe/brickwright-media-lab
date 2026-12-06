// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const media = name => new URL(`../dos-guest-media/${name}`, import.meta.url);
const artifacts = JSON.parse(readFileSync(media('artifacts.json')));
const manifest = JSON.parse(readFileSync(media('brickwright-at.json')));
function verified(name) {
    const bytes = readFileSync(media(name));
    assert.deepEqual({bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex')},
        artifacts[name], name);
    return bytes;
}
function member(archive, name) {
    return execFileSync('unzip', ['-p', fileURLToPath(media(archive)), name], {maxBuffer: 3 * 1024 * 1024});
}
const {url, sha256} = manifest.slots.floppy;
assert.equal(artifacts[url].sha256, sha256);
const floppy = verified(url);
const editor = 'grafx2.zip';
const extender = 'cwsdpmi.zip';
const coprocessor = 'emu387.zip';
const mouse = 'cutemouse.zip';
for (const archive of [editor, extender, coprocessor, mouse]) verified(archive);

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

const tileName = 'TILE.BMP';
const side = 24;
const pixelBytes = side * side;
function starterBitmap() {
    // Match the lesson's original 24 × 24 tile and classic skin palette.
    const palette = [0x000000, 0x808080, 0xffffff, 0x404040, 0x00e0ff, 0xffb020, 0xef4060, 0x60de70,
        0x103048, 0x9080ff, 0x4080d0, 0xc060b0, 0xe8e070, 0x706048, 0xc0c0c0, 0x506070];
    const offset = 54 + palette.length * 4;
    const bytes = Buffer.alloc(offset + pixelBytes);
    bytes.write('BM');
    for (const [at, value] of [[2, bytes.length], [10, offset], [14, 40], [18, side],
        [22, side], [34, pixelBytes], [46, palette.length]]) bytes.writeUInt32LE(value, at);
    bytes.writeUInt16LE(1, 26);
    bytes.writeUInt16LE(8, 28);
    palette.forEach((value, i) => bytes.writeUInt32LE(value, 54 + i * 4));
    for (let n = 8; n <= 14; n++) {
        bytes[offset + (side - 1 - 11) * side + n] = 1;
        bytes[offset + (side - 1 - n) * side + 11] = 1;
    }
    return bytes;
}

function readTile(bytes) {
    const bmp = Buffer.from(bytes);
    assert.ok(bmp.length >= 54, 'bitmap contains its full header');
    assert.equal(bmp.toString('ascii', 0, 2), 'BM');
    assert.equal(bmp.readUInt32LE(14), 40);
    assert.equal(bmp.readInt32LE(18), side);
    assert.equal(bmp.readInt32LE(22), side);
    assert.equal(bmp.readUInt16LE(28), 8);
    assert.equal(bmp.readUInt32LE(30), 0);
    const offset = bmp.readUInt32LE(10);
    assert.ok(offset >= 54 && offset + pixelBytes <= bmp.length, 'bitmap contains its pixels');
    return Array.from(bmp.subarray(offset, offset + pixelBytes), index => {
        const color = 54 + index * 4;
        assert.ok(color + 4 <= offset, 'palette entry precedes the pixels');
        return bmp.subarray(color, color + 3).toString('hex');
    });
}

const packageFile = name => member(editor, `apps/grafx2/${name}`);
const resources = 'share/grafx2';
const ini = packageFile(`${resources}/gfx2def.ini`).toString('latin1')
    .replace(/^  Skin_file = *$/m, '  Skin_file = skin_cla.png')
    .replace(/^  Font_file = *$/m, '  Font_file = font_cla.png');
const geometry = {cylinders: 306, heads: 4, sectors: 17};
const files = [
    ['BIN/GRAFX2.EXE', packageFile('bin/grafx2.exe')],
    ['GPL-2_0.TXT', packageFile('doc/gpl-2_0.txt')],
    ['README.TXT', packageFile('doc/readme.txt')],
    ['SHARE/GRAFX2/GFX2DEF.INI', Buffer.from(ini, 'latin1')],
    ['SHARE/GRAFX2/GFX2.GIF', packageFile(`${resources}/gfx2.gif`)],
    ['SHARE/GRAFX2/SKINS/SKIN_CLA.PNG', packageFile(`${resources}/skins/skin_cla.png`)],
    ['SHARE/GRAFX2/SKINS/FONT_CLA.PNG', packageFile(`${resources}/skins/font_cla.png`)],
    ['CWSDPMI.EXE', member(extender, 'BIN/CWSDPR0.EXE')],
    ['COPYING.CWS', member(extender, 'DOC/CWSDPMI/COPYING.CWS')],
    ['EMU387.DXE', member(coprocessor, 'bin/emu387.dxe')],
    ['COPYING.DJ', member(coprocessor, 'copying.dj')],
    ['COPYING', member(coprocessor, 'copying')],
    ['CTMOUSE.EXE', member(mouse, 'bin/ctmouse.exe')],
    ['CTMOUSE.LIC', member(mouse, 'source/ctmouse/copying')]
].map(([path, bytes]) => {
    const directory = path.split('/');
    const [name, ext = ''] = directory.pop().split('.');
    return {name: name.padEnd(8) + ext.padEnd(3), directory: directory.map(name => name.padEnd(11)), bytes};
});
const {image: hdd} = buildFat16({geometry, volLabel: 'GRAFX2 LAB', files});
const startup = Buffer.from([
    '@ECHO OFF', 'C:', 'SET LFN=N', 'SET 387=N', 'SET EMU387=C:\\EMU387.DXE',
    'CWSDPMI -p -s-', 'CTMOUSE /P', 'A:', 'C:\\BIN\\GRAFX2.EXE /mode 320x200 TILE.BMP', ''
].join('\r\n'), 'ascii');

function boot(disk) {
    const adapter = createI80386Adapter({profile: manifest.machineConfig});
    const {machine} = adapter;
    const {applied, errors} = applyMedia({kind: manifest.machine, adapter, machine},
        {bios, floppy: disk, hdd, 'vga-rom': vga});
    assert.deepEqual(errors, []);
    assert.deepEqual(applied.toSorted(), ['bios', 'floppy', 'hdd', 'vga-rom']);
    machine.reset();

    const terminal = new InteractiveConsole({
        step: () => machine.step(),
        keyIn: code => adapter.keyIn(code),
        mem: {subarray: (start, end) => Uint8Array.from({length: end - start},
            (_, i) => machine._read386(start + i))}
    }, {perKeySteps: 25_000});
    const screen = () => terminal.screen().match(/.{80}/g).map(row => row.trimEnd()).join('\n').trimEnd();
    const frame = () => renderI80386VgaFrame(machine);
    const pixel = (v, x, y) => v.rgba.subarray((y * v.width + x) * 4, (y * v.width + x) * 4 + 3);
    const tick = (ms = 100) => adapter.advanceNs(ms * 1_000_000);
    function waitFor(accept, label, attempts = 150) {
        for (let i = 0; i < attempts; i++) {
            const result = accept();
            if (result) return result;
            tick();
        }
        const current = frame();
        if (process.env.BW_GRAFX2_PROOF_SCREEN && current?.rgba) {
            const {width, height, rgba} = current;
            const rgb = Buffer.alloc(width * height * 3);
            for (let i = 0; i < width * height; i++) rgb.set(rgba.subarray(i * 4, i * 4 + 3), i * 3);
            writeFileSync(process.env.BW_GRAFX2_PROOF_SCREEN,
                Buffer.concat([Buffer.from(`P6\n${width} ${height}\n255\n`), rgb]));
        }
        assert.fail(`${label}:\n${screen()}`);
    }

    waitFor(() => /(?:^|\n)A:\\>$/i.test(screen()), 'FreeDOS command prompt', 450);
    assert.deepEqual(terminal.type('rungfx\n'), []);
    waitFor(() => {
        const v = frame();
        if (v?.width !== 320 || v.height !== 200) return false;
        const [red, green] = pixel(v, 11, 11);
        return red > 80 && red < 165 && red === green && pixel(v, 257, 164)[2] > 160;
    }, 'GrafX2 did not render the tile and palette', 1_200);

    function findCursor() {
        const v = frame();
        const white = (x, y) => pixel(v, x, y).every(channel => channel >= 240);
        for (let y = 6; y < 139; y++) {
            for (let x = 6; x < 314; x++) {
                if (white(x - 4, y) && white(x + 4, y) && white(x, y - 4) && white(x, y + 4)) return {x, y};
            }
        }
        return null;
    }
    function move(dx, dy) {
        assert.equal(adapter.mouseIn({dx, dy}), true);
        tick(240);
    }
    function aim(x, y) {
        const delta = d => Math.sign(d) * Math.min(20, Math.ceil(Math.abs(d) / 2));
        for (let i = 0; i < 50; i++) {
            const current = waitFor(findCursor, 'GrafX2 mouse crosshair', 20);
            if (Math.abs(current.x - x) <= 1 && Math.abs(current.y - y) <= 1) return current;
            move(delta(x - current.x), delta(y - current.y));
        }
        assert.fail(`GrafX2 crosshair did not reach ${x},${y}`);
    }
    function click(buttons = 1) {
        assert.equal(adapter.mouseIn({buttons}), true);
        tick(600);
        assert.equal(adapter.mouseIn({buttons: 0}), true);
        tick(240);
    }
    return {
        crop() {
            const v = frame();
            return Array.from({length: pixelBytes}, (_, i) =>
                Buffer.from(pixel(v, i % side, Math.floor(i / side))).toString('hex'));
        },
        paint() {
            aim(258, 133);
            move(0, 46);
            click();
            waitFor(() => Math.max(...pixel(frame(), 244, 151)) > 32,
                'GrafX2 did not select a visible foreground color', 30);
            move(0, -60);
            aim(8, 8);
            assert.equal(adapter.mouseIn({buttons: 1}), true);
            tick(400);
            assert.equal(adapter.mouseIn({dx: 1, buttons: 1}), true);
            tick(450);
            assert.equal(adapter.mouseIn({buttons: 0}), true);
            tick(240);
            aim(45, 37); // keep the crosshair clear of the tile
        },
        save(original) {
            aim(183, 132);
            move(0, 31);
            click(2); // Right-click the disk icon to save under the current name.
            waitFor(() => pixel(frame(), 120, 94)[0] > 80, 'overwrite confirmation', 30);
            move(-36, -56);
            click(); // Confirm Yes in the overwrite dialog.
            return waitFor(() => {
                const fdc = machine.chips.fdc1;
                if (fdc.phase !== 'command' || fdc.cmdBuf.length || fdc.exec) return false;
                const image = adapter.captureFloppy();
                const data = Buffer.from(readFile(image, tileName) ?? []);
                if (data.length < 54 || data.equals(original)) return false;
                const offset = data.readUInt32LE(10);
                return offset >= 54 && offset + pixelBytes <= data.length && image;
            }, 'GrafX2 did not save the edited tile', 100);
        }
    };
}

const original = starterBitmap();
let disk = injectFile(Uint8Array.from(floppy), tileName, original);
disk = injectFile(disk, 'RUNGFX.BAT', startup);
const guest = boot(disk);
console.log('GrafX2 rendered the 320 × 200 editor and 24 × 24 starter.');
const before = guest.crop();
guest.paint();
const changed = guest.crop();
const painted = changed.filter((color, i) => color !== before[i]).length;
assert.ok(painted > 0 && painted <= 2, 'PS/2 stroke paints one or two pixels');
console.log(`The PS/2 mouse edited ${painted} tile pixel(s).`);
const exported = guest.save(original);
const saved = readTile(readFile(exported, tileName));
const start = readTile(original);
assert.equal(saved.filter((color, i) => color !== start[i]).length, painted, 'saved pixels match the stroke');
assert.deepEqual(Buffer.from(readFile(disk, tileName)), original);
assert.deepEqual(boot(exported).crop(), changed, 'fresh GrafX2 guest opens the edited tile');
console.log('GrafX2 saved the edited BMP and a fresh FreeDOS boot reopened it.');
