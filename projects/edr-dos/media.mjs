import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const manifest = JSON.parse(readFileSync(new URL('brickwright-media.json', import.meta.url), 'utf8'));
export const publisherArchive = fileURLToPath(new URL(manifest.slots.releaseZip, import.meta.url));

export function verify(bytes, sha256, name) {
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, name);
    return bytes;
}

export function readPublisherFloppy(archive = publisherArchive) {
    const path = resolve(archive);
    verify(readFileSync(path), manifest.release.sha256, 'publisher ZIP checksum');
    const {file, sha256, geometry} = manifest.floppy;
    const size = geometry.cylinders * geometry.heads * geometry.sectors * geometry.bytesPerSector;
    const floppy = execFileSync('unzip', ['-p', path, file], {maxBuffer: size + 1});
    assert.equal(floppy.length, size, 'publisher floppy size');
    return verify(floppy, sha256, 'publisher floppy checksum');
}
