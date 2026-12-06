#!/usr/bin/env bash
# SPDX-License-Identifier: BSD-3-Clause
set -euo pipefail
cd "$(dirname "$0")"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
node --input-type=module - "$work" <<'JS'
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const {archive} = JSON.parse(readFileSync('brickwright-media.json'));
const response = await fetch(archive.url, {signal: AbortSignal.timeout(60_000)});
assert.ok(response.ok, `TinyASM archive HTTP ${response.status}`);
const bytes = Buffer.from(await response.arrayBuffer());
assert.equal(createHash('sha256').update(bytes).digest('hex'), archive.sha256, 'TinyASM archive SHA-256');
writeFileSync(join(process.argv[2], 'tinyasm.zip'), bytes);
JS
mv "$work/tinyasm.zip" tinyasm.zip
