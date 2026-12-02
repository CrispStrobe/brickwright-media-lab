import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const proof = fileURLToPath(new URL('proof.mjs', import.meta.url));
const run = (script, ...args) => spawnSync(process.execPath, [script, ...args], {encoding: 'utf8'});

function workspace(t) {
    const directory = mkdtempSync(join(tmpdir(), 'unix-v7-proof-'));
    t.after(() => rmSync(directory, {recursive: true, force: true}));
    return directory;
}

test('UNIX V7 proof verifies and extracts the original image, and preserves an existing destination', t => {
    const root = workspace(t);
    const verify = run(proof);
    assert.equal(verify.status, 0, verify.stderr);
    assert.match(verify.stdout, /10 MiB disk and bundled Caldera license/);
    const output = join(root, 'unix_v7_rl.dsk');
    const extracted = run(proof, '--extract', output);
    assert.equal(extracted.status, 0, extracted.stderr);
    const disk = readFileSync(output);
    assert.equal(disk.length, 10 * 1024 * 1024);
    assert.equal(createHash('sha256').update(disk).digest('hex'),
        '235426852d2fdc2b7b3432f46bb2174d579a6e730f84d66f1464a2ae564a1c81');

    const existing = 'custom disk contents';
    writeFileSync(output, existing);
    const repeated = run(proof, '--extract', output);
    assert.equal(repeated.status, 1);
    assert.match(repeated.stderr, /EEXIST/);
    assert.equal(readFileSync(output, 'utf8'), existing);
});

test('UNIX V7 extraction rejects malformed arguments, an altered kit and an altered notice', t => {
    const missingDestination = run(proof, '--extract');
    assert.equal(missingDestination.status, 1);
    assert.match(missingDestination.stderr, /Usage: node proof\.mjs/);

    const root = workspace(t);
    const output = join(root, 'unix_v7_rl.dsk');
    const copiedProof = join(root, 'proof.mjs');
    for (const name of ['proof.mjs', 'brickwright-media.json', 'AncientUnix.pdf']) {
        copyFileSync(new URL(name, import.meta.url), join(root, name));
    }
    const zip = join(root, 'uv7swre.zip');
    writeFileSync(zip, 'altered archive');
    const badKit = run(copiedProof, '--extract', output);
    assert.equal(badKit.status, 1);
    assert.match(badKit.stderr, /UNIX V7 kit checksum differs/);
    assert.equal(existsSync(output), false);

    copyFileSync(new URL('uv7swre.zip', import.meta.url), zip);
    writeFileSync(join(root, 'AncientUnix.pdf'), 'altered notice');
    const badNotice = run(copiedProof, '--extract', output);
    assert.equal(badNotice.status, 1);
    assert.match(badNotice.stderr, /Caldera license differs/);
    assert.equal(existsSync(output), false);
});
