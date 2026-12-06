#!/usr/bin/env bash
# SPDX-License-Identifier: BSD-3-Clause
# Fetch and verify the desktop archive and its GPL notice.
set -euo pipefail
cd "$(dirname "$0")"
work=$(mktemp -d ./.opengem-fetch.XXXXXX)
trap 'rm -r "$work"' EXIT
node --input-type=module - "$work" <<'JS'
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const {archive, licenseNotice} = JSON.parse(readFileSync('brickwright-media.json'));
for (const [file, ref] of [['OPENGEM7-RC3.zip', archive], ['LICENSE.TXT', licenseNotice]]) {
    const bytes = execFileSync('curl', ['-fsSL', '--max-time', '60', ref.url], {maxBuffer: 8 * 1024 * 1024});
    assert.equal(createHash('sha256').update(bytes).digest('hex'), ref.sha256, file);
    writeFileSync(join(process.argv[2], file), bytes);
}
JS
mv "$work/OPENGEM7-RC3.zip" "$work/LICENSE.TXT" .
if [[ "${1:-}" == --extract ]]; then
    unzip -o OPENGEM7-RC3.zip
fi
