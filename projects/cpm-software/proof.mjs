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
const readManifest = name => JSON.parse(readFileSync(join(here, name), 'utf8'));
const workbench = readManifest('workbench.brickwright-media.json');
const demo = readManifest('brickwright-media.json');

const files = Object.fromEntries(Object.entries({
    [workbench.program.name]: workbench.slots.cpmsys,
    ...workbench.mount
}).map(([name, {url, sha256}]) => {
    const bytes = readFileSync(join(here, url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, name);
    return [name, bytes];
}));
assert.equal(workbench.mount['SIEVE.COM'].url, demo.slots.com);

const bootOptions = {
    Z80Machine, CPM64K, files,
    ccpBdos: readFileSync(join(board, 'roms/cpm/cpm22-64k.bin')),
    bios: readFileSync(join(board, 'roms/cpm/bios.bin'))
};

function bootWorkbench() {
    let transcript = '';
    const system = createCpmSystem({
        ...bootOptions,
        onSerial: byte => { transcript += String.fromCharCode(byte); }
    });

    return {
        command(line) {
            const start = transcript.length;
            if (line) system.sendText(line + '\r');
            for (let step = 0; step < 5_000_000; step++) {
                system.step();
                if (transcript.length > start && transcript.endsWith('A>')) return transcript.slice(start);
            }
            assert.fail(`No A> prompt after ${line || 'cold boot'}: ${JSON.stringify(transcript.slice(start))}`);
        },
        transcript: () => transcript
    };
}

const {command, transcript} = bootWorkbench();
command();
const directory = command('DIR');
assert.match(directory, /HELLO\s+COM/i);
assert.match(directory, /SIEVE\s+COM/i);
assert.match(directory, /GUIDE\s+TXT/i);
const guide = command('TYPE GUIDE.TXT');
assert.match(guide, /CP\/M WORKBENCH/);
assert.doesNotMatch(guide, /[\x00\x1a]/);
assert.match(command('HELLO'), /Hello from CP\/M 2\.2 on BrickWright!/);
const sieve = command('SIEVE');
for (const expected of demo.expect) assert.ok(sieve.includes(expected), JSON.stringify(sieve));

command('REN COPY.TXT=GUIDE.TXT');
assert.match(command('TYPE COPY.TXT'), /CP\/M WORKBENCH/);
assert.match(command('TYPE GUIDE.TXT'), /GUIDE\.TXT\?/);
command('ERA COPY.TXT');
const finalDirectory = command('DIR');
assert.doesNotMatch(finalDirectory, /GUIDE\s+TXT|COPY\s+TXT/i);
assert.match(finalDirectory, /HELLO\s+COM/i);
assert.match(finalDirectory, /SIEVE\s+COM/i);
const fresh = bootWorkbench().command;
fresh();
assert.match(fresh('DIR'), /GUIDE\s+TXT/i);
console.log(transcript());
console.log('Real CP/M 2.2 workbench passed: two programs, TYPE, REN and ERA on one disk, and fresh boot restores the guide.');
