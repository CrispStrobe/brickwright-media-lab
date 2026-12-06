// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const media = name => new URL(`../dos-guest-media/${name}`, import.meta.url);
const manifest = JSON.parse(readFileSync(media('brickwright-at.json')));
function verified(file, artifact) {
    const bytes = readFileSync(media(file));
    assert.deepEqual({bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex')},
        artifact, file);
    return bytes;
}
const {url, sha256} = manifest.slots.floppy;
const floppyArtifact = JSON.parse(readFileSync(media('artifacts.json')))[url];
assert.equal(floppyArtifact.sha256, sha256);
const floppy = verified(url, floppyArtifact);
const archive = 'wde-dos.zip';
verified(`tools/${archive}`, JSON.parse(readFileSync(media('tools/artifacts.json')))[archive]);
function member(name) {
    return execFileSync('unzip', ['-p', fileURLToPath(media(`tools/${archive}`)), name]);
}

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

const sectorSize = 512;
const sampleSector = 5;
const originalText = 'BRICKWRIGHT FAT LAB\r\n';
const editedText = 'CRICKWRIGHT FAT LAB\r\n';
function sampleDisk() {
    // Match the lesson's 64 KiB FAT12 layout: one reserved sector, two
    // one-sector FATs, two root-directory sectors and then cluster 2.
    const sectorCount = 128;
    const bytes = Buffer.alloc(sectorSize * sectorCount);
    bytes.set([0xeb, 0x3c, 0x90]);
    bytes.write('BRICKWRT', 3);
    for (const [offset, value] of [[11, sectorSize], [14, 1], [17, 32], [19, sectorCount],
        [22, 1], [24, 8], [26, 1]]) bytes.writeUInt16LE(value, offset);
    bytes[13] = 1;
    bytes[16] = 2;
    bytes[21] = 0xf0;
    bytes[38] = 0x29;
    bytes.writeUInt32LE(0x42574c42, 39);
    bytes.write('BRICK LAB  FAT12   ', 43);
    bytes.set([0x55, 0xaa], 510);
    for (const sector of [1, 2]) bytes.set([0xf0, 0xff, 0xff], sector * sectorSize);
    return injectFile(Uint8Array.from(bytes), 'SAMPLE.TXT', Buffer.from(originalText));
}
function nestedDisk(image) {
    const nested = readFile(image, 'LAB.IMG');
    assert.equal(nested?.length, 128 * sectorSize, 'floppy contains the 64 KiB image');
    return Buffer.from(nested);
}

function boot(disk) {
    const adapter = createI80386Adapter({profile: manifest.machineConfig});
    const {machine} = adapter;
    const {applied, errors} = applyMedia({kind: manifest.machine, adapter, machine},
        {bios, floppy: disk, 'vga-rom': vga});
    assert.deepEqual(errors, []);
    assert.deepEqual(applied.toSorted(), ['bios', 'floppy', 'vga-rom']);
    machine.reset();

    const terminal = new InteractiveConsole({
        step: () => machine.step(),
        keyIn: code => adapter.keyIn(code),
        mem: {subarray: (start, end) => Uint8Array.from({length: end - start},
            (_, i) => machine._read386(start + i))}
    }, {rows: 50, perKeySteps: 15_000});
    const screen = () => terminal.screen().match(/.{80}/g).map(row => row.trimEnd()).join('\n').trimEnd();
    function waitFor(expected, label) {
        for (let tries = 0; tries < 240; tries++) {
            const output = screen();
            if (expected.test(output)) return output;
            terminal.spin(500_000);
        }
        assert.fail(`${label}:\n${screen()}`);
    }
    function key(...codes) {
        for (const code of codes) {
            assert.equal(adapter.keyIn(code), true);
            terminal.spin(20_000);
        }
    }

    const prompt = /^A:\\>$/m;
    waitFor(prompt, 'FreeDOS command prompt');
    assert.deepEqual(terminal.type('wde -m lab.img\n'), []);
    const output = waitFor(/F7-Save/, 'WDe menu');
    const row = output.split('\n').findIndex(line => line.includes('F7-Save'));
    assert.ok(row >= 42, 'WDe uses a bottom menu in 80-by-50 text mode');
    const {width, height, rgba} = renderI80386VgaFrame(machine);
    assert.deepEqual([width, height], [720, 400]);
    const menuPixels = rgba.subarray(row * 8 * width * 4, (row + 1) * 8 * width * 4);
    assert.ok(menuPixels.some((byte, i) => i % 4 < 3 && byte !== menuPixels[i % 4]),
        'the bottom menu has visible foreground pixels');

    return {
        snapshot: () => adapter.captureFloppy(),
        openSample(firstLetter) {
            waitFor(/BRICKWRT/, 'OEM field in boot sector');
            for (let i = 0; i < 3; i++) key(0xe0, 0x51, 0xe0, 0xd1); // Page Down
            waitFor(/SAMPLE/, 'sample entry in root directory');
            terminal.tap(0x1c);
            waitFor(new RegExp(firstLetter + 'RICKWRIGHT FAT'), 'sample sector contents');
        },
        edit() {
            terminal.tap(0x0f); // Tab switches to ASCII editing.
            terminal.tap(0x2e, {shift: true});
            waitFor(/CRICKWRIGHT FAT/, 'unsaved edit in the sector view');
        },
        saveAndClose() {
            terminal.tap(0x41); // F7
            waitFor(/Finished Writing to Disk/, 'write confirmation');
            terminal.tap(0x1c);
            waitFor(/F7-Save/, 'editor after writing');
            terminal.tap(0x01);
            waitFor(/Quit/, 'quit confirmation');
            terminal.tap(0x15);
            waitFor(prompt, 'returned to FreeDOS');
        }
    };
}

const sample = sampleDisk();
let disk = Uint8Array.from(floppy);
for (const [name, data] of [
    ['WDE.COM', member('BIN/WDE.COM')],
    ['WDE.TXT', member('DOC/WDE/LICENSE.TXT')],
    ['LAB.IMG', sample]
]) disk = injectFile(disk, name, data);
assert.equal(Buffer.from(readFile(sample, 'SAMPLE.TXT')).toString('ascii'), originalText);
const guest = boot(disk);
guest.openSample('B');
guest.edit();
assert.deepEqual(nestedDisk(guest.snapshot()), Buffer.from(sample), 'typing alone leaves the floppy intact');
guest.saveAndClose();

const exported = guest.snapshot();
const expected = Buffer.from(sample);
expected[sampleSector * sectorSize] = 0x43;
const edited = nestedDisk(exported);
assert.deepEqual(edited, expected, 'only byte 0 of sector 5 changed');
assert.equal(Buffer.from(readFile(edited, 'SAMPLE.TXT')).toString('ascii'), editedText);
assert.deepEqual(nestedDisk(disk), Buffer.from(sample), 'the input floppy remains pristine');
boot(exported).openSample('C');
console.log('WDe rendered its 50-row menu, saved one sector byte and reopened the edited sample.');
