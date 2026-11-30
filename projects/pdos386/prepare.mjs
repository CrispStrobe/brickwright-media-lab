import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {readPublisherVhd} from './media.mjs';

const [input, output, ...extra] = process.argv.slice(2);
assert(input && output && !extra.length, 'Usage: node prepare.mjs /path/to/pdos.vhd /path/to/pdos386.img');
const raw = readPublisherVhd(input);
writeFileSync(output, raw, {flag: 'wx'});
console.log(`Wrote ${raw.length} raw bytes to ${output}.`);
console.log(`SHA-256 ${createHash('sha256').update(raw).digest('hex')}`);
