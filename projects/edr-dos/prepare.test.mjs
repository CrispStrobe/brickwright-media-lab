import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {manifest, publisherArchive, readPublisherFloppy, verify} from './media.mjs';

const prepare = fileURLToPath(new URL('prepare.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [prepare, ...args], {encoding: 'utf8'});

test('preparing EDR-DOS rejects an altered publisher archive without creating an image', t => {
    const root = mkdtempSync(join(tmpdir(), 'edr-dos-prepare-'));
    t.after(() => rmSync(root, {recursive: true, force: true}));
    const damaged = join(root, 'release.zip');
    const output = join(root, 'edrdos.img');
    writeFileSync(damaged, Buffer.concat([readFileSync(publisherArchive), Buffer.from([0])]));
    const result = run(output, damaged);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /publisher ZIP checksum/);
    assert.equal(existsSync(output), false);
});

test('preparing EDR-DOS emits the verified floppy once and preserves an existing output', t => {
    const root = mkdtempSync(join(tmpdir(), 'edr-dos-prepare-'));
    t.after(() => rmSync(root, {recursive: true, force: true}));
    const output = join(root, 'edrdos.img');
    const result = run(output);
    assert.equal(result.status, 0, result.stderr);
    const floppy = readPublisherFloppy();
    assert.deepEqual(readFileSync(output), floppy);
    const repeated = run(output);
    assert.equal(repeated.status, 1);
    assert.match(repeated.stderr, /EEXIST/);
    assert.deepEqual(readFileSync(output), floppy);
});

test('the published disk and both corresponding source archives match their pins', () => {
    assert.equal(readPublisherFloppy().length, 1440 * 1024);
    for (const {file, sha256} of manifest.sources) {
        verify(readFileSync(new URL(file, import.meta.url)), sha256, file);
    }
});
