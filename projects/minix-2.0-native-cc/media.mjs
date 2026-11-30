import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

export const manifest = JSON.parse(readFileSync(new URL('brickwright-media.json', import.meta.url), 'utf8'));
export const geometry = manifest.geometry;
export const publisherArchive = new URL(manifest.slots.upstreamDisk, import.meta.url);
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export function verify(bytes, digest, name) {
    assert.equal(sha256(bytes), digest, name);
    return bytes;
}

export function readPublisherDisk(path = publisherArchive) {
    const {release} = manifest;
    const archive = verify(readFileSync(path), release.sha256, 'upstream gzip checksum');
    const disk = verify(gunzipSync(archive, {maxOutputLength: release.imageBytes}),
        release.imageSha256, 'upstream image checksum');
    assert.equal(disk.length, release.imageBytes, 'upstream image length');
    assert.equal(disk.readUInt16LE(510), 0xaa55, 'MBR signature');
    assert.equal(disk[446], 0x80, 'the first partition is active');

    const sectorBytes = 512;
    const ataBytes = geometry.cylinders * geometry.heads * geometry.sectors * sectorBytes;
    assert.equal((disk.readUInt32LE(454) + disk.readUInt32LE(458)) * sectorBytes, ataBytes,
        'the ATA image ends at the partition boundary');
    assert.equal(disk.length - ataBytes, 32 * sectorBytes, 'publisher padding length');
    assert(disk.subarray(ataBytes).every(byte => byte === 0), 'publisher padding is empty');
    return new Uint8Array(disk.buffer, disk.byteOffset, ataBytes);
}
