// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const fromProject = name => readFileSync(new URL(name, import.meta.url));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
function verified(bytes, expected, label) {
    assert.equal(sha256(bytes), expected, `${label} SHA-256`);
    return bytes;
}

const {archive, xtBios} = JSON.parse(fromProject('brickwright-media.json'));
verified(fromProject(archive.file), archive.sha256, 'uHex archive');
const archivePath = fileURLToPath(new URL(archive.file, import.meta.url));
const member = name => execFileSync('unzip', ['-p', archivePath, `EDIT/UHEX/${name}`]);
const editor = verified(member('UHEX.COM'), archive.executableSha256, 'UHEX.COM');
const notice = verified(member('UHEX.TXT'), archive.noticeSha256, 'UHEX.TXT');
const original = Buffer.from('BRICKWRIGHT HEX LAB\r\n', 'ascii');
const edited = Buffer.from('CRICKWRIGHT HEX LAB\r\n', 'ascii');

const romBytes = verified(fromProject(xtBios.file), xtBios.sha256, 'Brickwright XT BIOS');

const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const load = file => import(pathToFileURL(resolve(board, file)));
const {runI8086FloppyBundle} = await load('src/machine-media-i8086.js');
const {createI80386Adapter} = await load('src/i80386-adapter.js');
const {applyMedia} = await load('src/machine-media.js');
const {injectFile, readFile} = await load('src/dos-fat-inject.js');
const {InteractiveConsole} = await load('src/interactive-console.js');

function boot(manifest, disk) {
    const floppy = manifest.slots.floppy;
    const at = manifest.machine === 'i80386';
    let machine;
    let capture;
    if (at) {
        const adapter = createI80386Adapter({profile: manifest.machineConfig});
        ({machine} = adapter);
        const bios = readFileSync(resolve(board, 'roms/free-at-bios/BIOS-bochs-legacy'));
        const vga = readFileSync(resolve(board, 'roms/free-at-bios/vgabios-lgpl.bin'));
        const {applied, errors} = applyMedia({kind: manifest.machine, adapter, machine},
            {bios, floppy: disk, 'vga-rom': vga});
        assert.deepEqual(errors, []);
        assert.deepEqual(applied.toSorted(), ['bios', 'floppy', 'vga-rom']);
        machine.reset();
        capture = () => adapter.captureFloppy?.() ?? machine.chips.fdc1.drives[0].image.slice();
    } else {
        ({machine} = runI8086FloppyBundle({
            ...manifest, slots: {floppy: floppy.url}, floppy: {geometry: floppy.geometry}
        }, {[floppy.url]: disk}, {romBytes}));
        capture = () => disk.slice();
    }
    const terminal = new InteractiveConsole(at ? {
        step: () => machine.step(),
        keyIn: key => machine.keyIn(key),
        mem: {subarray: (start, end) => Uint8Array.from({length: end - start},
            (_, offset) => machine._read386(start + offset))}
    } : machine, {perKeySteps: 15_000});
    const screen = () => terminal.screen().match(/.{80}/g).map(row => row.trim()).filter(Boolean).join('\n');
    function waitFor(expected, label) {
        for (let tries = 0; tries < 250; tries++) {
            if (expected.test(screen())) return;
            terminal.spin(100_000);
        }
        assert.fail(`${manifest.title}: ${label}\n${screen()}`);
    }

    const prompt = /(?:^|\n)A:\\>$/i;
    waitFor(prompt, 'cold boot prompt');
    return {
        capture,
        openSample(expected) {
            assert.deepEqual(terminal.type('uhex sample.bin\n'), []);
            waitFor(expected, 'opened sample in uHex');
        },
        editAndSave() {
            assert.deepEqual(terminal.type('43'), []);
            waitFor(/CRICKWRIGHT HEX/, 'changed the selected byte');
            // Tap Alt+S through the BIOS keyboard path, including every break byte.
            machine.keyIn(0x38);
            terminal.spin(terminal.perKey);
            terminal.tap(0x1f);
            machine.keyIn(0xb8);
            terminal.spin(terminal.perKey);
            waitFor(/File saved\./i, 'save acknowledgement');
            terminal.tap(0x01);
            waitFor(prompt, 'closed editor and flushed the DOS file');
        }
    };
}

for (const name of ['brickwright-media.json', 'brickwright-at.json']) {
    const manifest = JSON.parse(fromProject(`../dos-guest-media/${name}`));
    const {url, sha256: digest} = manifest.slots.floppy;
    const pristine = verified(fromProject(`../dos-guest-media/${url}`), digest, manifest.title);
    let disk = Uint8Array.from(pristine);
    for (const [file, bytes] of [['UHEX.COM', editor], ['UHEX.TXT', notice], ['SAMPLE.BIN', original]]) {
        disk = injectFile(disk, file, bytes);
    }
    const session = boot(manifest, disk);
    session.openSample(/BRICKWRIGHT HEX/);
    session.editAndSave();
    const exported = session.capture();
    assert.equal(exported.length, pristine.length);
    assert.deepEqual(Buffer.from(readFile(exported, 'SAMPLE.BIN')), edited);
    assert.equal(readFile(pristine, 'SAMPLE.BIN'), null);
    const reopened = boot(manifest, exported.slice());
    reopened.openSample(/CRICKWRIGHT HEX/);
    console.log(`${manifest.title}: edited byte 42 to 43, saved, and reopened the exported floppy.`);
}
