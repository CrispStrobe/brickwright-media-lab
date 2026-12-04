import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {verifyPackage} from './proof.mjs';

const read = filename => readFileSync(new URL(filename, import.meta.url));

test('the pinned supplier receipt agrees with the disk and all eight DFS members', () => {
    assert.equal(verifyPackage(read('bbct.ssd'), read('bbc-disk.json')), 8);
});

test('rejects a truncated disk, an altered member and a replacement receipt', () => {
    const image = read('bbct.ssd');
    const receipt = read('bbc-disk.json');
    assert.throws(() => verifyPackage(image.subarray(0, -1), receipt), /SSD size differs/);
    const changed = Buffer.from(image);
    changed[512] ^= 1;
    assert.throws(() => verifyPackage(changed, receipt), /SSD checksum differs/);
    assert.throws(() => verifyPackage(image, Buffer.from('{}')), /supplier receipt checksum differs/);
});
