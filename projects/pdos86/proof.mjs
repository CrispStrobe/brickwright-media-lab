// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';

const {values: {at: useAt, 'mit-at': useMitAt}} =
    parseArgs({options: {at: {type: 'boolean'}, 'mit-at': {type: 'boolean'}}});
if (useAt && useMitAt) throw new Error('Choose one AT firmware profile');
const board = resolve(process.env.BW_BOARD_DIR ||
    fileURLToPath(new URL('../../../bw-board', import.meta.url)));
const load = path => import(pathToFileURL(resolve(board, path)));
const createTarget = useMitAt ?
    async (_kind, opts) => (await load('src/i80386-target.js')).createI80386Target(opts) :
    (await load('src/debug-target-factory.js')).createDebugTarget;
const {charToScancode} = await load('src/interactive-console.js');
const {PCXT8086} = await load('src/i8086-machine.js');
const {applyMedia} = await load('src/machine-media.js');
const {installFloppyDriveType} = await load('src/machine-media-i8086.js');
const {buildBios} = await load('scripts/build-bios.mjs');
const {readFile} = await load('src/dos-fat-inject.js');
const manifest = JSON.parse(readFileSync(new URL('brickwright-media.json', import.meta.url)));
const original = readFileSync(new URL(manifest.floppy.file, import.meta.url));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
assert.equal(original.length, manifest.floppy.bytes);
assert.equal(sha256(original), manifest.floppy.sha256);

const prompt = manifest.run.prompt;
const readmeText = 'If this scrolled by too fast, try:';

async function boot(kind, image) {
    const xt = kind === 'i8086';
    const rom = xt ? buildBios().bytes : null;
    const {target, adapter} = await createTarget(kind, xt ?
        {config: PCXT8086, rom, romAt: 0x100000 - rom.length} :
        useMitAt ? {} : {profile: manifest.run.at.machineConfig});
    const {machine} = adapter;
    if (xt) {
        installFloppyDriveType(machine);
        machine.chips.fdc1.insert(0, Uint8Array.from(image), manifest.floppy.geometry);
    } else if (useMitAt) {
        const {bios} = manifest.run.mitAt;
        const firmware = readFileSync(new URL(bios.file, import.meta.url));
        assert.equal(firmware.length, bios.bytes);
        assert.equal(sha256(firmware), bios.sha256);
        adapter.loadBiosRom(firmware);
        adapter.attachFloppyImage(image, true);
    } else {
        const firmware = name => new Uint8Array(readFileSync(resolve(board, 'roms/free-at-bios', name)));
        const applied = applyMedia({kind, adapter, machine}, {
            floppy: Uint8Array.from(image),
            bios: firmware('BIOS-bochs-legacy'),
            'vga-rom': firmware('vgabios-lgpl.bin')
        });
        assert.deepEqual(applied.errors, []);
        assert.deepEqual(applied.applied.sort(), ['bios', 'floppy', 'vga-rom']);
    }
    machine.reset();

    const screen = () => {
        const bytes = target.readMem('mem', 0xb8000, 25 * 160);
        return Array.from({length: 25}, (_, row) => {
            const cells = Array.from({length: 80}, (_, col) => bytes[row * 160 + col * 2]);
            return String.fromCharCode(...cells).replace(/[^ -~]/g, ' ').trimEnd();
        }).join('\n').trimEnd();
    };
    const wait = (expected, label, seconds = 20) => {
        for (let tick = 0; tick < seconds * 10; tick++) {
            adapter.advanceNs(100_000_000);
            const text = screen();
            if (text.endsWith(prompt) && expected.test(text)) return;
        }
        assert.fail(`${kind}: ${label} was not visible after ${seconds}s of guest time\n${screen()}`);
    };
    function command(line, expected) {
        for (const char of line + '\n') {
            const [code, shifted] = charToScancode(char);
            assert.equal(shifted, false, 'Use lowercase commands and unshifted punctuation.');
            for (const byte of [code, code | 0x80]) {
                const accepted = target.keyIn(byte);
                if (useMitAt) assert.equal(accepted, true, 'Keyboard rejected a scheduled byte');
                adapter.advanceNs(50_000_000);
            }
        }
        wait(expected, line);
    }
    const close = () => target.destroy?.();
    try {
        wait(/Welcome to PCOMM/, 'PCOMM startup', useMitAt ? 110 : 240);
    } catch (error) {
        close();
        throw error;
    }
    return {command, capture: () => adapter.captureFloppy(), close};
}

if (useMitAt) {
    const at = await boot('i80386', original);
    try {
        at.command('dir', /README[.]TXT +728/i);
        at.command('type readme.txt', new RegExp(readmeText));
        assert.equal(sha256(at.capture()), manifest.floppy.sha256);
    } finally {
        at.close();
    }
    console.log('MIT AT/CGA booted, listed README.TXT and displayed it on CGA.');
} else if (!useAt) {
    const xt = await boot('i8086', original);
    try {
        xt.command('dir', /README[.]TXT +728/i);
        xt.command('type readme.txt', new RegExp(readmeText));
    } finally {
        xt.close();
    }
    console.log('PC/XT booted, listed README.TXT and displayed it on CGA.');
} else {
    assert.equal(readFile(original, 'CHECK.TXT'), null);
    const at = await boot('i80386', original);
    let saved;
    try {
        at.command('copy readme.txt check.txt', /Copied 728 bytes/i);
        saved = at.capture();
        assert.equal(saved.length, original.length);
        const copy = readFile(saved, 'CHECK.TXT');
        assert.equal(copy?.length, 728);
        assert.deepEqual(copy, readFile(original, 'README.TXT'));
        assert.equal(sha256(original), manifest.floppy.sha256);
    } finally {
        at.close();
    }
    console.log('386 AT copied README.TXT and captured its floppy.');
    const reopened = await boot('i80386', saved);
    try {
        reopened.command('type check.txt', new RegExp(readmeText));
    } finally {
        reopened.close();
    }
    console.log('386 AT read CHECK.TXT after booting the captured floppy.');
}
