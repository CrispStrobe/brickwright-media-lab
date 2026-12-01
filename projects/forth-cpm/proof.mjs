#!/usr/bin/env node
// SPDX-License-Identifier: BSD-2-Clause
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const board = process.env.BW_BOARD_DIR || join(here, '..', '..', '..', 'bw-board');
const {createCpmSystem} = await import(pathToFileURL(join(board, 'src/cpm-system.js')));
const {Z80Machine, CPM64K} = await import(pathToFileURL(join(board, 'src/z80-machine.js')));
const {runDos} = await import(pathToFileURL(join(board, 'scripts/run-dos.mjs')));
const manifest = JSON.parse(readFileSync(join(here, 'brickwright-media.json'), 'utf8'));
const dosProject = join(here, '..', 'forth-dos');
const dosManifest = JSON.parse(readFileSync(join(dosProject, 'brickwright-media.json'), 'utf8'));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const com = readFileSync(join(here, manifest.slots.com));
const exe = join(dosProject, dosManifest.slots.exe);
assert.equal(sha256(com), manifest.toolchain.binarySha256);
assert.equal(sha256(readFileSync(exe)), dosManifest.toolchain.binarySha256);
const ccpBdos = readFileSync(join(board, 'roms/cpm/cpm22-64k.bin'));
const bios = readFileSync(join(board, 'roms/cpm/bios.bin'));

function runCpm(source) {
    const files = {'FORTH.COM': com};
    if (source !== undefined) files['PROG.FTH'] = Buffer.from(source);
    let output = '';
    const system = createCpmSystem({
        ccpBdos, bios, files, Z80Machine, CPM64K,
        onSerial: byte => { output += String.fromCharCode(byte); }
    });

    function command(line) {
        const start = output.length;
        if (line) system.sendText(line + '\r');
        for (let step = 0; step < 30_000_000; step++) {
            system.step();
            if (output.length > start && output.endsWith('A>')) return output.slice(start);
        }
        assert.fail(`CP/M did not return to A> after ${line || 'cold boot'}: ${JSON.stringify(output.slice(start))}`);
    }

    command();
    const directory = command('DIR');
    assert.match(directory, /FORTH\s+COM/i);
    assert.equal(/PROG\s+FTH/i.test(directory), source !== undefined);
    const listing = command('FORTH');
    assert.match(listing, /^FORTH[\r\n]/, 'CCP accepted the command');
    assert.ok(listing.endsWith('A>'), 'CCP reached the warm boot prompt');
    return listing;
}

const demo = runCpm(readFileSync(join(here, manifest.mount['PROG.FTH']), 'utf8'));
for (const expected of manifest.expect) assert.ok(demo.includes(expected), JSON.stringify(demo));
assert.match(runCpm(), /[\r\n]\?[\r\n]/, 'missing file is reported by the real guest');

const source = readFileSync(join(here, 'samples/portable.fth'), 'utf8');
assert.ok(Buffer.byteLength(source) > 128, 'the source crosses a CP/M record boundary');
const changed = source.replace('4 remaining !', '6 remaining !');
assert.notEqual(changed, source);

for (const [name, program, total] of [['original', source, 28], ['edited', changed, 42]]) {
    const cpmOutput = runCpm(program);
    assert.match(cpmOutput, new RegExp(`^total=${total} *\\r?$`, 'm'));
    assert.match(cpmOutput, /^division=3 *\r?$/m);
    let dosOutput = '';
    const {result} = runDos({
        program: exe,
        preset: dosManifest.program.preset,
        variant: dosManifest.program.variant,
        max: dosManifest.program.max,
        preloaded: {'PROG.FTH': Buffer.from(program)}
    }, {write: text => { dosOutput += text; }});
    assert.ok(result.terminated, `DOS exceeded its instruction budget after ${result.steps} instructions`);
    assert.equal(result.exitCode, 0);
    assert.match(dosOutput, new RegExp(`^total=${total} *\\r?$`, 'm'));
    assert.match(dosOutput, /^division=3\.5 *\r?$/m);
    console.log(`${name} worksheet: total ${total} on both targets, division 3 on CP/M and 3.5 on DOS (${result.steps} DOS instructions).`);
}
console.log(`Real CP/M CCP/BDOS and disk BIOS passed, including DIR, warm boot and the missing-file check. BIOS ${sha256(bios)}.`);
