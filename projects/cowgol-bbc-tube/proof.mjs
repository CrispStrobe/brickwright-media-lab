import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const manifest = JSON.parse(readFileSync(new URL('brickwright-media.json', import.meta.url), 'utf8'));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export function verifyPackage(image, receiptBytes) {
    const {slots: {disk}, release} = manifest;
    assert.equal(image.length, disk.bytes, 'Cowgol SSD size differs');
    assert.equal(sha256(image), disk.sha256, 'Cowgol SSD checksum differs');
    assert.equal(sha256(receiptBytes), release.receiptSha256, 'Cowgol supplier receipt checksum differs');

    const receipt = JSON.parse(receiptBytes);
    assert.equal(receipt.imageBytes, disk.bytes, 'Supplier receipt names a different disk size');
    assert.equal(receipt.imageSha256, disk.sha256, 'Supplier receipt names a different disk checksum');

    for (const [name, member] of Object.entries(receipt.members)) {
        const offset = member.startSector * 256;
        const contents = image.subarray(offset, offset + member.bytes);
        assert.equal(contents.length, member.bytes, `DFS member ${name} runs past end of disk`);
        assert.equal(sha256(contents), member.sha256, `DFS member ${name} checksum differs`);
    }
    return Object.keys(receipt.members).length;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
    const directory = process.argv[2] ?? fileURLToPath(new URL('.', import.meta.url));
    assert(process.argv.length <= 3, 'Usage: node proof.mjs [download-directory]');
    const count = verifyPackage(
        readFileSync(resolve(directory, manifest.slots.disk.file)),
        readFileSync(resolve(directory, manifest.proofInputs[0])),
    );
    console.log(`Verified the Cowgol SSD, its supplier receipt and ${count} DFS members.`);
}
