import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';

const args = process.argv.slice(2);
assert(args.length === 0 || (args.length === 2 && args[0] === '--extract' && args[1]),
    'Usage: node proof.mjs [--extract output.dsk]');

const read = name => readFileSync(new URL(name, import.meta.url));
const {slots: {disk}, licenseFile} = JSON.parse(read('brickwright-media.json'));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const extract = (name, maxBuffer) => execFileSync('unzip', ['-p', disk.file, name], {
    cwd: new URL('.', import.meta.url), maxBuffer
});
assert.equal(sha256(read(disk.file)), disk.sha256, 'UNIX V7 kit checksum differs');
const image = extract(disk.entry, 11 * 1024 * 1024);
assert.equal(image.length, 10 * 1024 * 1024);
assert.equal(sha256(image), disk.entrySha256);
assert(extract(licenseFile).equals(read(licenseFile)), 'Caldera license differs from the notice in the kit');
if (args.length) writeFileSync(args[1], image, {flag: 'wx'});
console.log('Verified the UNIX V7 RL02 kit, 10 MiB disk and bundled Caldera license.');
