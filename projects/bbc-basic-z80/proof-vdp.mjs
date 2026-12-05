// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';

const {values: {export: outputPath, reopen: inputPath}} = parseArgs({
    options: {export: {type: 'string'}, reopen: {type: 'string'}}
});
assert.ok(!outputPath || !inputPath, 'Choose either --export or --reopen');

const board = resolve(process.env.BW_BOARD_DIR ||
    fileURLToPath(new URL('../../../bw-board', import.meta.url)));
const load = path => import(pathToFileURL(resolve(board, path)));
const {createZ80Target} = await load('src/z80-target-factory.js');
const {CPM64K} = await load('src/z80-machine.js');
const {installCpmSystem} = await load('src/cpm-system.js');
const manifest = JSON.parse(readFileSync(new URL('brickwright-media.json', import.meta.url)));
const basic = readFileSync(new URL(manifest.slots.com, import.meta.url));
assert.equal(createHash('sha256').update(basic).digest('hex'), manifest.components[0].sha256);

const rom = name => new Uint8Array(readFileSync(resolve(board, 'roms/cpm', name)));
const config = {...CPM64K, ports: [...CPM64K.ports, {kind: 'vdp', name: 'vdp1', at: 0x98}]};
async function boot(savedDisk) {
    const {adapter, target} = await createZ80Target({config});
    const {machine} = adapter;
    const {disk} = installCpmSystem(machine, {
        ccpBdos: rom('cpm22-64k.bin'),
        bios: rom('bios-vdp.bin'),
        files: {'BBCBASIC.COM': basic}
    });
    if (savedDisk) {
        assert.equal(savedDisk.length, disk.length, 'Incorrect CP/M disk geometry');
        disk.set(savedDisk);
    }
    const vdp = machine.chips.vdp1;
    assert.ok(vdp, 'The Z80 machine exposes the TMS9918A');

    const screenRows = () => Array.from({length: 24}, (_, row) => {
        const start = vdp.nameBase + row * 40;
        return String.fromCharCode(...vdp.vram.subarray(start, start + 40));
    });
    const text = rows => rows.map(row => row.trimEnd()).join('\n');

    function waitFor(expected, previous) {
        for (let batch = 0; batch <= 2400; batch++) {
            const rows = screenRows();
            const screen = text(rows);
            if (screen !== previous && expected.test(screen)) return rows;
            for (let step = 0; step < 400; step++) machine.step();
        }
        assert.fail(`Missing ${expected}\n${screenRows().join('\n')}`);
    }

    function enter(line, expected) {
        const previous = text(screenRows());
        for (const byte of Buffer.from(line + '\r')) assert.ok(target.sendSerial(byte));
        return waitFor(expected, previous);
    }

    waitFor(/^A>\s*$/m);
    return {disk, machine, target, vdp, enter};
}

const program = 'BWPROOF.BAS';

function startBasic(session) {
    session.enter('BBCBASIC', /BBC BASIC \(Z80\) Version 5\.00[\s\S]*\n>\s*$/);
}

async function checkSavedProgram(savedDisk) {
    const reopened = await boot(savedDisk);
    reopened.enter('DIR', /BWPROOF\s+BAS[\s\S]*\nA>\s*$/);
    startBasic(reopened);
    reopened.enter(`LOAD "${program}"`, /LOAD "BWPROOF\.BAS"\n>\s*$/);
    reopened.enter('LIST', /20 +PRINT "SAVED";I[\s\S]*\n>\s*$/);
    reopened.enter('RUN', /\nSAVED1\nSAVED2\nSAVED3\n>\s*$/);
}

if (inputPath) {
    await checkSavedProgram(readFileSync(inputPath));
    console.log('Reopened the exported CP/M disk and ran its saved BASIC program.');
    process.exit(0);
}

const main = await boot();
const pristine = main.disk.slice();
const {machine, target, vdp, enter} = main;
enter('DIR', /BBCBASIC\s+COM[\s\S]*\nA>\s*$/);
startBasic(main);

for (const [expression, expected] of [['2+2', 4], ['7*6', 42]]) {
    const rows = enter('PRINT ' + expression, new RegExp(`^ +${expected} *\\n>\\s*$`, 'm'));
    const row = rows.findIndex(line => line.trim() === String(expected));
    const col = rows[row].indexOf(String(expected));
    const nextFrame = vdp.frame;
    for (let step = 0; vdp.frame === nextFrame && step < 10; step++) {
        for (let index = 0; index < 4000; index++) machine.step();
    }

    const frame = target.video();
    assert.equal(frame.mode, 'text');
    assert.equal(frame.signal, true);
    assert.deepEqual([frame.width, frame.height], [256, 192]);
    assert.ok(frame.frame > nextFrame, 'The guest advances to a new video frame');

    const background = frame.rgba.slice(0, 4);
    for (let digit = 0; digit < String(expected).length; digit++) {
        let foreground = 0;
        for (let y = row * 8; y < (row + 1) * 8; y++) {
            const left = 8 + (col + digit) * 6;
            for (let x = left; x < left + 6; x++) {
                const pixel = (y * frame.width + x) * 4;
                if (frame.rgba.subarray(pixel, pixel + 4).some((value, i) => value !== background[i])) foreground++;
            }
        }
        assert.ok(foreground > 0 && foreground < 48, 'A visible digit is drawn in the result cell');
    }
    console.log(`PRINT ${expression} displayed ${expected} on the 256 × 192 TMS9918A.`);
}

for (const [line, echo] of [
    ['10 FOR I=1 TO 3', /10 FOR I=1 TO 3\n>\s*$/],
    ['20 PRINT "DISK";I', /20 PRINT "DISK";I\n>\s*$/],
    ['30 NEXT I', /30 NEXT I\n>\s*$/],
    ['20 PRINT "SAVED";I', /20 PRINT "SAVED";I\n>\s*$/]
]) {
    enter(line, echo);
}
enter(`SAVE "${program}"`, /SAVE "BWPROOF\.BAS"\n>\s*$/);
assert.notDeepEqual(main.disk, pristine, 'BASIC SAVE must change the backing disk');
const savedDisk = main.disk.slice();

await checkSavedProgram(savedDisk);

const control = await boot(pristine);
startBasic(control);
control.enter(`LOAD "${program}"`, /\nFile not found\n>\s*$/i);
if (outputPath) writeFileSync(outputPath, savedDisk, {flag: 'wx'});
console.log('Edited BASIC program survived SAVE, a fresh CP/M boot, LIST and RUN. The original disk rejected LOAD.');
