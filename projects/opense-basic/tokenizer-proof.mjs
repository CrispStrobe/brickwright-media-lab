// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const downloaded = process.argv[3] === '--downloaded';
assert.equal(process.argv.length, downloaded ? 4 : 3,
    'Usage: node tokenizer-proof.mjs TOKENIZER_OUTPUT_DIRECTORY [--downloaded]');
const directory = resolve(process.argv[2]);
const fixture = readFileSync(new URL('./sumsq.bas', import.meta.url), 'utf8');
const {default: createModule} = await import(pathToFileURL(join(directory, 'zmakebas.mjs')));
const compiledWasm = await WebAssembly.compile(readFileSync(join(directory, 'zmakebas.wasm')));
const tapeArgs = ['-a', '10', '-n', 'BW LESSON', '-o', 'program.tap', 'program.bas'];

function native(source) {
    writeFileSync(join(directory, 'program.bas'), source);
    const {status, stderr, error} = spawnSync(join(directory, 'zmakebas'), tapeArgs, {cwd: directory, encoding: 'utf8'});
    if (error) throw error;
    return {status, stderr};
}

async function wasm(source) {
    const errors = [];
    const module = await createModule({
        printErr: line => errors.push(line),
        instantiateWasm(imports, receive) {
            receive(new WebAssembly.Instance(compiledWasm, imports));
        }
    });
    module.FS.writeFile('program.bas', source);
    const exitCode = process.exitCode;
    try {
        const status = module.callMain([...tapeArgs]);
        return {
            status,
            errors,
            tape: module.FS.analyzePath('program.tap').exists ? module.FS.readFile('program.tap') : null
        };
    } finally {
        // Emscripten propagates the guest status to Node. Keep it local to this call.
        process.exitCode = exitCode;
    }
}

for (const [name, source, expectedHash] of [
    ['original', fixture, '87c9371d82d6460d34391755d93c0d7b5b979db61cf4b8e82354fe1b7e075cb0'],
    ['edited', fixture.replace('TO 5', 'TO 6'), '198526050625f247854f8d84654df05db8b812c8d7e4bdaad084105f0ba8daf1']
]) {
    const browser = await wasm(source);
    assert.equal(browser.status, 0, browser.errors.join('\n'));
    assert.equal(createHash('sha256').update(browser.tape).digest('hex'), expectedHash, `${name} WASM TAP SHA-256`);
    if (!downloaded) {
        const host = native(source);
        assert.equal(host.status, 0, host.stderr);
        const tape = readFileSync(join(directory, 'program.tap'));
        assert.deepEqual(browser.tape, new Uint8Array(tape), `${name} native and WASM TAP bytes`);
    }
    writeFileSync(join(directory, `${name}.tap`), browser.tape);
}

const rejected = await wasm('99999 PRINT "Invalid line"\n');
assert.equal(rejected.status, 1);
assert.match(rejected.errors.join('\n'), /line 1: line no\. out of range/i);
assert.equal(rejected.tape, null);

const recovered = await wasm(fixture);
assert.equal(recovered.status, 0);
assert.deepEqual(recovered.tape, new Uint8Array(readFileSync(join(directory, 'original.tap'))));
console.log(downloaded ? 'The downloaded tokenizer reproduced both reviewed TAP hashes.'
    : 'Native and WASM tokenizers produced identical TAP files.');
console.log('An invalid line produced no tape, and a fresh run recovered.');
