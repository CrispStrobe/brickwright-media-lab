#!/usr/bin/env bash
# SPDX-License-Identifier: BSD-3-Clause
set -euo pipefail
cd "$(dirname "$0")"
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';

const {reader, packer} = JSON.parse(readFileSync('brickwright-media.json'));
const downloads = await Promise.all([reader, packer].map(async ref => {
    const response = await fetch(ref.url, {signal: AbortSignal.timeout(60_000)});
    assert.ok(response.ok, `${ref.file} HTTP ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    assert.equal(createHash('sha256').update(bytes).digest('hex'), ref.sha256, `${ref.file} SHA-256`);
    return [ref.file, bytes];
}));
for (const [file, bytes] of downloads) writeFileSync(file, bytes);
JS
