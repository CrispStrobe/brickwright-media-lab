#!/usr/bin/env bash
# SPDX-License-Identifier: BSD-3-Clause
set -euo pipefail
cd "$(dirname "$0")"
work=$(mktemp -d ./.opense-fetch.XXXXXX)
trap 'rm -r "$work"' EXIT
node --input-type=module - "$work" <<'JS'
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const work = process.argv[2];
const {archive, rom} = JSON.parse(readFileSync('brickwright-media.json'));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const file = join(work, 'opense-basic.deb');
const data = execFileSync('curl', ['-fsSL', '--max-time', '45', archive.url]);
assert.equal(digest(data), archive.sha256, 'Debian binary package SHA-256');
writeFileSync(file, data);
const compressed = execFileSync('ar', ['p', file, 'data.tar.xz']);
// GNU tar needs an explicit compression option when reading from stdin.
const member = name => execFileSync('tar', ['-xJOf', '-', name], {
    input: compressed,
    stdio: ['pipe', 'pipe', 'inherit']
});
const bytes = member(archive.romMember);
assert.equal(bytes.length, rom.bytes, 'OpenSE BASIC ROM size');
assert.equal(digest(bytes), rom.sha256, 'OpenSE BASIC ROM SHA-256');
writeFileSync(join(work, 'opense.rom'), bytes);
writeFileSync(join(work, 'copyright'), member(archive.noticeMember));
JS
mv "$work/opense.rom" "$work/copyright" .
