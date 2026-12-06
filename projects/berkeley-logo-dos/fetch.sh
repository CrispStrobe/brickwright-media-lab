#!/usr/bin/env bash
# SPDX-License-Identifier: BSD-3-Clause
set -euo pipefail
cd "$(dirname "$0")"
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';

const {archive} = JSON.parse(readFileSync('brickwright-media.json'));
const response = await fetch(archive.url, {signal: AbortSignal.timeout(60_000)});
assert.ok(response.ok, `Berkeley Logo download HTTP ${response.status}`);
const bytes = Buffer.from(await response.arrayBuffer());
assert.equal(bytes.length, archive.bytes, 'publisher archive size');
assert.equal(createHash('sha256').update(bytes).digest('hex'), archive.sha256, 'publisher archive SHA-256');
writeFileSync(archive.file, bytes);
JS
