import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {manifest, publisherArchive, readPublisherFloppy} from './media.mjs';

const [output, archive = publisherArchive, ...extra] = process.argv.slice(2);
assert(output && !extra.length, 'Usage: node prepare.mjs OUTPUT.img [PUBLISHER.zip]');
const floppy = readPublisherFloppy(archive);
writeFileSync(output, floppy, {flag: 'wx'});
console.log(`Wrote ${floppy.length} bytes to ${output}`);
console.log(`SHA-256 ${manifest.floppy.sha256}`);
