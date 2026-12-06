// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

assert.equal(process.argv.length, 3, 'Usage: node tokenizer-proof.mjs TOKENIZER_OUTPUT_DIRECTORY');
const directory = resolve(process.argv[2]);
const fixture = readFileSync(new URL('./sumsq.bas', import.meta.url), 'utf8');
const {default: createModule} = await import(pathToFileURL(join(directory, 'zmakebas.mjs')));
const tapeArgs = ['-a', '10', '-n', 'BW LESSON', '-o', 'program.tap', 'program.bas'];

function native(source) {
    writeFileSync(join(directory, 'program.bas'), source);
    const {status, stderr, error} = spawnSync(join(directory, 'zmakebas'), tapeArgs, {cwd: directory, encoding: 'utf8'});
    if (error) throw error;
    return {status, stderr};
}

async function wasm(source) {
    const errors = [];
    const module = await createModule({printErr: line => errors.push(line)});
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

for (const [name, source] of [
    ['original', fixture],
    ['edited', fixture.replace('TO 5', 'TO 6')]
]) {
    const host = native(source);
    assert.equal(host.status, 0, host.stderr);
    const browser = await wasm(source);
    assert.equal(browser.status, 0, browser.errors.join('\n'));
    const tape = readFileSync(join(directory, 'program.tap'));
    assert.deepEqual(browser.tape, new Uint8Array(tape), `${name} native and WASM TAP bytes`);
    writeFileSync(join(directory, `${name}.tap`), browser.tape);
}

const rejected = await wasm('99999 PRINT "Invalid line"\n');
assert.equal(rejected.status, 1);
assert.match(rejected.errors.join('\n'), /line 1: line no\. out of range/i);
assert.equal(rejected.tape, null);

const recovered = await wasm(fixture);
assert.equal(recovered.status, 0);
assert.deepEqual(recovered.tape, new Uint8Array(readFileSync(join(directory, 'original.tap'))));
console.log('Native and WASM tokenizers produced identical TAP files. An invalid line produced no tape, and a fresh run recovered.');
