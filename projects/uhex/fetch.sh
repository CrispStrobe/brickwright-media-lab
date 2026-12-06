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

const {archive, xtBios} = JSON.parse(readFileSync('brickwright-media.json'));
await Promise.all([archive, xtBios].map(async ref => {
    const response = await fetch(ref.url, {signal: AbortSignal.timeout(60_000)});
    assert.ok(response.ok, `${ref.file} HTTP ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    assert.equal(createHash('sha256').update(bytes).digest('hex'), ref.sha256, `${ref.file} SHA-256`);
    writeFileSync(join(process.argv[2], ref.file), bytes);
}));
JS
mv "$work/uhex.zip" "$work/xt-bios.bin" .
