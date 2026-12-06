#!/usr/bin/env bash
# SPDX-License-Identifier: BSD-3-Clause
set -euo pipefail

if [[ $# != 1 || -e "$1" ]]; then
    echo "Usage: $0 NEW_OUTPUT_DIRECTORY" >&2
    exit 2
fi

project=$(cd "$(dirname "$0")" && pwd)
staging=$(mktemp -d "${1%/}.XXXXXX")
trap 'if [[ -d "$staging" ]]; then rm -r "$staging"; fi' EXIT

cp "$project/"{fetch.sh,brickwright-media.json} "$staging/"
(cd "$staging" && ./fetch.sh)
node --input-type=module - "$staging" <<'JS'
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const directory = process.argv[2];
const {source, rom} = JSON.parse(readFileSync(join(directory, 'brickwright-media.json')));
const downloads = {
    'opense-basic_3.2.1.orig.tar.xz': source,
    'opense-basic_3.2.1-1.debian.tar.xz': source.packaging,
    'COPYING': source.licenseText
};
const checksums = [`${rom.sha256}  opense.rom`];
for (const [file, {url, sha256}] of Object.entries(downloads)) {
    const bytes = execFileSync('curl', ['-fsSL', '--max-time', '45', url]);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, file);
    writeFileSync(join(directory, file), bytes);
    checksums.push(`${sha256}  ${file}`);
}
const notice = readFileSync(join(directory, 'copyright'));
checksums.push(`${createHash('sha256').update(notice).digest('hex')}  copyright`);
writeFileSync(join(directory, 'SHA256SUMS'), checksums.join('\n') + '\n');
JS

rm "$staging/"{fetch.sh,brickwright-media.json}
mv "$staging" "$1"
