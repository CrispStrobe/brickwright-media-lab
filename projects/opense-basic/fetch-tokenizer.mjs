// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';

assert.equal(process.argv.length, 3, 'Usage: node fetch-tokenizer.mjs NEW_OUTPUT_DIRECTORY');
const directory = resolve(process.argv[2]);
const manifest = JSON.parse(await readFile(new URL('./tokenizer-media.json', import.meta.url), 'utf8'));
const signal = AbortSignal.timeout(30_000);
const files = await Promise.all(Object.entries(manifest.files).map(async ([name, expected]) => {
    const url = new URL(name, manifest.mediaBase);
    const response = await fetch(url, {redirect: 'error', signal});
    assert.ok(response.ok, `${name} download returned HTTP ${response.status}`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    assert.equal(bytes.length, expected.bytes, `${name} size`);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expected.sha256, `${name} SHA-256`);
    return [name, bytes];
}));

await mkdir(directory, {mode: 0o700});
try {
    for (const [name, bytes] of files) {
        await writeFile(join(directory, name), bytes, {flag: 'wx'});
    }
} catch (error) {
    await rm(directory, {recursive: true});
    throw error;
}
console.log(`Verified ${manifest.tool} ${manifest.version} in ${directory}`);
