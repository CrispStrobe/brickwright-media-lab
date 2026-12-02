import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const read = name => readFileSync(new URL(name, import.meta.url));
const {slots: {disk}, licenseFile} = JSON.parse(read('brickwright-media.json'));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const extract = (name, maxBuffer) => execFileSync('unzip', ['-p', disk.file, name], {
    cwd: new URL('.', import.meta.url), maxBuffer
});
assert.equal(sha256(read(disk.file)), disk.sha256);
const image = extract(disk.entry, 11 * 1024 * 1024);
assert.equal(image.length, 10 * 1024 * 1024);
assert.equal(sha256(image), disk.entrySha256);
assert.deepEqual(extract(licenseFile), read(licenseFile));
