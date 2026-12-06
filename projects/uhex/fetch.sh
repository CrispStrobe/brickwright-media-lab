#!/usr/bin/env bash
# SPDX-License-Identifier: BSD-3-Clause
set -euo pipefail
cd "$(dirname "$0")"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
node --input-type=module - "$work" <<'JS'
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

const {archive, xtBios} = JSON.parse(readFileSync('brickwright-media.json'));
for (const ref of [archive, xtBios]) {
    const destination = join(process.argv[2], ref.file);
    execFileSync('curl', [
        '--fail', '--location', '--silent', '--show-error',
        '--retry', '3', '--retry-all-errors', '--retry-max-time', '60',
        '--connect-timeout', '10', '--max-time', '30',
        '--output', destination, ref.url
    ], {stdio: ['ignore', 'ignore', 'inherit']});
    const bytes = readFileSync(destination);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), ref.sha256, `${ref.file} SHA-256`);
}
JS
mv "$work/uhex.zip" "$work/xt-bios.bin" .
