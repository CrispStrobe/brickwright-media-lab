#!/usr/bin/env bash
# SPDX-License-Identifier: BSD-3-Clause
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp ./sudoku86.zip.XXXXXX)
trap 'rm -f "$tmp"' EXIT
url=$(node -p "require('./brickwright-media.json').archive.url")
curl -fsSL --max-time 60 -o "$tmp" "$url"
node --input-type=module - "$tmp" <<'JS'
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const {archive} = JSON.parse(readFileSync('brickwright-media.json'));
const bytes = readFileSync(process.argv[2]);
assert.equal(bytes.length, archive.bytes, 'Sudoku86 archive size');
assert.equal(createHash('sha256').update(bytes).digest('hex'), archive.sha256, 'Sudoku86 archive SHA-256');
JS
mv "$tmp" sudoku86.zip
