// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const manifest = JSON.parse(readFileSync(new URL('./brickwright-media.json', import.meta.url), 'utf8'));
const flash = manifest.slots.flash;
const bytes = readFileSync(new URL(flash.file, import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'), flash.sha256);
const board = process.env.BW_BOARD_DIR ||
    (process.env.BW_INTEGRATED_ROOT && join(process.env.BW_INTEGRATED_ROOT, 'node_modules/bw-board'));
assert.ok(board, 'Set BW_BOARD_DIR or BW_INTEGRATED_ROOT to the Brickwright emulator.');
const {runRp2040Bundle} = await import(pathToFileURL(join(board, 'src/machine-media-rp2040.js')));
const {createRp2040jsAdapter} = await import(pathToFileURL(join(board, 'src/rp2040js-adapter.js')));
const {parseUF2} = await import(pathToFileURL(join(board, 'src/uf2.js')));
const programs = [
    {input: 'let a=40\r'},
    {input: 'print "PICCOLO-PROOF ";a+2\r'},
    {input: 'end\rLIST\rRUN\r', expect: ['\r\nPICCOLO-PROOF 42\r\n>']},
    {input: 'NEW\rprint "unterminated\rRUN\r', expect: ['Unterminated string\r\n']},
    {input: 'NEW\rloop:\rgoto loop:\rRUN\r\x03', expect: ['\r\nStopped\r\n>']},
    {input: 'NEW\rprint 9*7\rRUN\r', expect: ['\r\n63\r\n>']},
    {input: 'SAVE "proof.bas"\r', expect: ['\r\nSaved proof.bas\r\n>']},
    {input: 'NEW\rprint "PICCOLO-STORED"\rSAVE "proof.bas"\rFILES\r',
        expect: ['\r\nSaved proof.bas\r\n>', '\r\nproof.bas\r\n>']},
    {input: 'NEW\rLOAD "proof.bas"\rLOAD "missing.bas"\rRUN\r',
        expect: ['\r\nLoaded proof.bas\r\n>', '\r\nCould not open file\r\n>', '\r\nPICCOLO-STORED\r\n>']}
];
// The shared proof runner consumes the original string-slot manifest shape.
const result = runRp2040Bundle({...manifest, slots: {flash: flash.file}, programs}, {[flash.file]: bytes});
assert.ok(result.ok, JSON.stringify({output: result.output, programs: result.programs}, null, 2));
const {offset, length} = manifest.program.flashStorage;
const {image} = parseUF2(bytes);
assert.ok(image.length <= offset, 'executable flash ends before LittleFS');
function boot (flashImage) {
    const adapter = createRp2040jsAdapter();
    const uart = adapter.rp2040.uart[0];
    let output = '';
    adapter.onSerial(byte => { output += String.fromCharCode(byte); });
    adapter.bootFromFlash(flashImage);
    function waitForPrompt (start) {
        for (let ms = 0; ms < 200; ms++) {
            adapter.advanceNs(1_000_000);
            if (output.length > start && output.endsWith('\r\n>')) return output.slice(start);
        }
        assert.fail(`UART prompt timed out: ${JSON.stringify(output.slice(start))}`);
    }
    waitForPrompt(0);
    return {adapter, command (line) {
        const start = output.length;
        const input = `${line}\r`;
        for (let i = 0; i < input.length; i += 16) {
            for (const char of input.slice(i, i + 16)) uart.feedByte(char.charCodeAt(0));
            adapter.advanceNs(1_000_000);
        }
        if (output.length > start && output.endsWith('\r\n>')) return output.slice(start);
        return waitForPrompt(start);
    }};
}
const rebooted = boot(result.adapter.rp2040.flash);
assert.match(rebooted.command('LOAD "proof.bas"'), /\r\nLoaded proof\.bas\r\n>$/);
assert.match(rebooted.command('RUN'), /\r\nPICCOLO-STORED\r\n>$/);

const corrupted = new Uint8Array(offset + length).fill(0xff);
corrupted.set(image);
corrupted[offset + 50] = 0x42;
const broken = boot(corrupted);
assert.match(broken.command('FILES'), /LittleFS could not mount/);
assert.deepEqual(broken.adapter.rp2040.flash.subarray(offset, offset + length), corrupted.subarray(offset));
console.log('PiccoloBASIC passed UART execution, errors, interruption, named-file overwrite, failed-load recovery, cold boot and corrupt-flash preservation.');

const xip = 0x10000000;
const originalLine = 'print "PICCOLO-STORED"';
const anchorLine = 'print "ANCHOR"';
// Exceed the inline file size so this transaction also allocates and erases a data block.
const replacementLines = Array.from({length: 10}, (_, i) => `print "PICCOLO-NEW line ${i} for interrupted-save recovery"`);
const saving = boot(result.adapter.rp2040.flash);
for (const line of ['NEW', anchorLine]) saving.command(line);
assert.match(saving.command('SAVE "anchor.bas"'), /\r\nSaved anchor.bas\r\n>$/);
for (const line of ['NEW', ...replacementLines]) saving.command(line);

const device = saving.adapter.rp2040;
const original = device.flash.slice(0, offset + length);
const writeUint8 = device.writeUint8;
const writes = [];
const operations = [];
device.writeUint8 = function (address, value) {
    if (address >= xip + offset && address < xip + offset + length) {
        const registers = this.core.registers;
        // The RP2040 ROM puts the byte count in r1 for erase and r2 for program.
        // During program, r1 instead points to the SRAM source buffer.
        const erase = registers[1] >= 1 && registers[1] <= length;
        const remaining = erase ? registers[1] : registers[2];
        let op = operations.at(-1);
        if (!op || writes.length === op.start + op.size) {
            assert.ok(remaining > 0 && remaining <= length, 'flash operation has a valid byte count');
            op = {start: writes.length, address, size: remaining, erase};
            operations.push(op);
        }
        const index = writes.length - op.start;
        assert.equal(erase, op.erase, 'operation kind is stable');
        assert.equal(address, op.address + index, 'consecutive flash byte stores');
        assert.equal(remaining, op.size - index, 'flash byte count decrements');
        if (erase) assert.equal(value, 0xff);
        writes.push({offset: address - xip, value});
    }
    return writeUint8.call(this, address, value);
};
try {
    assert.match(saving.command('SAVE "proof.bas"'), /\r\nSaved proof.bas\r\n>$/);
} finally {
    device.writeUint8 = writeUint8;
}
assert.ok(operations.some(op => op.erase), 'the replacement must erase flash');
assert.ok(operations.some(op => !op.erase), 'the replacement must program flash');
const last = operations.at(-1);
assert.equal(writes.length, last.start + last.size, 'the last flash operation completed');

function readListing (machine, name) {
    const loaded = machine.command(`LOAD "${name}"`);
    assert.ok(loaded.endsWith(`\r\nLoaded ${name}\r\n>`), JSON.stringify(loaded));
    const listing = machine.command('LIST');
    assert.ok(listing.startsWith('LIST\r\n'), JSON.stringify(listing));
    return listing.slice('LIST\r\n'.length, -1);
}

const previous = `${originalLine}\r\n`;
const replacement = `${replacementLines.join('\r\n')}\r\n`;
const cuts = [...new Set(operations.flatMap(({start, size}) => [start, start + Math.floor(size / 2), start + size]))];
// In the emulator these ROM operations take effect as ordered byte stores.
const retained = original.slice();
let applied = 0;
let old = 0;
let updated = 0;
for (const cut of cuts) {
    for (; applied < cut; applied++) retained[writes[applied].offset] = writes[applied].value;
    const fresh = boot(retained);
    const listing = readListing(fresh, 'proof.bas');
    assert.ok(listing === previous || listing === replacement, `invalid listing after flash write ${cut}`);
    if (cut === 0) assert.equal(listing, previous);
    if (cut === writes.length) assert.equal(listing, replacement);
    if (listing === previous) old++;
    else updated++;
    assert.equal(readListing(fresh, 'anchor.bas'), `${anchorLine}\r\n`, `unrelated file after flash write ${cut}`);
}
assert.deepEqual(retained, device.flash.subarray(0, retained.length), 'write trace reconstructs the saved flash exactly');
console.log(`PiccoloBASIC recovered both listings at ${cuts.length} cut points across ${operations.length} flash operations (${old} previous and ${updated} replacement).`);
