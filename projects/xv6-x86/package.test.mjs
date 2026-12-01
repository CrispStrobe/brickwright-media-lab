// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = file => readFileSync(new URL(file, import.meta.url));
const manifest = JSON.parse(read('brickwright-media.json'));

test('the xv6 manifest identifies the reviewed two-disk AT guest', () => {
    assert.equal(manifest.machine, 'i80386');
    assert.equal(manifest.machineConfig, 'xv6-4m');
    assert.equal(manifest.boot, true);
    assert.deepEqual(manifest.bios, {kind: 'bochs-lgpl'});
    assert.equal(manifest.license, 'MIT');
    assert.equal(manifest.licenseFile, 'media/LICENSE');
    assert.match(read(manifest.licenseFile).toString(), /^The xv6 software is:/);
    assert.deepEqual(Object.keys(manifest.slots), ['hdd', 'filesystem']);
});

test('each manifest slot matches the published raw disk and checksum', () => {
    const checksums = read('media/SHA256SUMS').toString();
    for (const [slot, file] of [['hdd', 'xv6.img'], ['filesystem', 'fs.img']]) {
        const {url, bytes, sha256} = manifest.slots[slot];
        assert.equal(url, `media/${file}`);
        const disk = read(url);
        assert.equal(bytes, disk.length, slot);
        assert.equal(bytes % 512, 0, slot);
        assert.equal(createHash('sha256').update(disk).digest('hex'), sha256, slot);
        assert.ok(checksums.split('\n').includes(`${sha256}  ${file}`), slot);
    }
});
