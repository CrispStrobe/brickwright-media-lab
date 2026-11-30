import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {publisherArchive, readPublisherDisk, sha256} from './media.mjs';

const [output, archive = publisherArchive, ...extra] = process.argv.slice(2);
assert(output && !extra.length, 'Usage: node prepare.mjs minix204.img [hd-64MB.img.gz]');
const disk = readPublisherDisk(archive);
writeFileSync(output, disk, {flag: 'wx'});
console.log(`Wrote ${disk.length} bytes to ${output}`);
console.log(`SHA-256 ${sha256(disk)}`);
