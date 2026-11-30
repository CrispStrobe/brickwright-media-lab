import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

export const manifest = JSON.parse(readFileSync(new URL('brickwright-media.json', import.meta.url), 'utf8'));
const sectorBytes = 512;
const {cylinders, heads, sectors} = manifest.geometry;
const rawLength = cylinders * heads * sectors * sectorBytes;
const sourceHash = '9ec1ded92f2ca19148c79314879d1223a9ba038b91e9bf51baab3acf6be09af7';

export function readPublisherVhd(path) {
    const bytes = readFileSync(path);
    assert.equal(bytes.length, rawLength + 2 * sectorBytes, 'expected the pinned PDOS/386 fixed VHD size');
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sourceHash,
        'expected the pinned PDOS/386 publisher disk');
    const footer = bytes.subarray(bytes.length - sectorBytes);
    assert.equal(footer.toString('ascii', 0, 8), 'conectix');
    assert.equal(footer.readUInt32BE(60), 2, 'expected a fixed VHD');
    assert.equal(footer.readBigUInt64BE(48), BigInt(rawLength + sectorBytes), 'VHD virtual size');
    assert.deepEqual([footer.readUInt16BE(56), footer[58], footer[59]], [cylinders, heads, sectors],
        'VHD and ATA geometry must agree');
    assert.equal(bytes.readUInt32LE(454) + bytes.readUInt32LE(458), rawLength / sectorBytes,
        'the active partition must fit in the raw disk');
    assert(bytes.subarray(rawLength, rawLength + sectorBytes).every(byte => byte === 0),
        'the single sector outside the CHS disk must be empty');
    return new Uint8Array(bytes.buffer, bytes.byteOffset, rawLength);
}
