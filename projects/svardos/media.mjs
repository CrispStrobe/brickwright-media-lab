import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

export const manifest = JSON.parse(readFileSync(new URL('brickwright-media.json', import.meta.url), 'utf8'));

export function verify(bytes, sha256, name) {
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, name);
    return bytes;
}

export function installerFloppy() {
    const {release, slots} = manifest;
    const zip = new URL(slots.releaseZip, import.meta.url);
    verify(readFileSync(zip), release.sha256, 'publisher archive');
    const floppy = verify(execFileSync('unzip', ['-p', fileURLToPath(zip), release.floppy], {maxBuffer: 2 * 1024 * 1024}),
        release.floppySha256, 'installer floppy');
    assert.equal(floppy.length, 1474560);
    return floppy;
}
