import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {geometry, publisherArchive, sha256} from './media.mjs';

const prepare = fileURLToPath(new URL('prepare.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [prepare, ...args], {encoding: 'utf8'});

test('the prepared raw disk and DOSBox config agree on the exact AT geometry', t => {
    const temporary = mkdtempSync(join(tmpdir(), 'minix-prepared-'));
    t.after(() => rmSync(temporary, {recursive: true, force: true}));
    const output = join(temporary, 'minix204.img');
    const config = readFileSync(new URL('minix204.conf', import.meta.url), 'utf8');
    const {sectors, heads, cylinders} = geometry;
    assert.ok(config.includes(`imgmount c minix204.img -t hdd -fs none -size 512,${sectors},${heads},${cylinders}\n`));
    const result = run(output);
    assert.equal(result.status, 0, result.stderr);
    const prepared = readFileSync(output);
    assert.equal(prepared.length, cylinders * heads * sectors * 512);
    assert.equal(sha256(prepared), '9a8c754f703e87422052d5e24e82bc59fb4379d72fdb53a3a8b6aeb85c7e2e39');
    const repeated = run(output);
    assert.equal(repeated.status, 1);
    assert.match(repeated.stderr, /EEXIST/);
    assert.equal(sha256(readFileSync(output)), sha256(prepared));
});

test('an altered publisher archive is refused before creating a raw disk', t => {
    const temporary = mkdtempSync(join(tmpdir(), 'minix-rejected-'));
    t.after(() => rmSync(temporary, {recursive: true, force: true}));
    const archive = join(temporary, 'changed.img.gz');
    const output = join(temporary, 'minix204.img');
    writeFileSync(archive, Buffer.concat([readFileSync(publisherArchive), Buffer.from([0])]));
    const result = run(output, archive);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /upstream gzip checksum/);
    assert.equal(existsSync(output), false);
});
