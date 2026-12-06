#!/usr/bin/env bash
# SPDX-License-Identifier: BSD-3-Clause
set -euo pipefail
cd "$(dirname "$0")"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
node --input-type=module - "$work" <<'JS'
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {promisify} from 'node:util';

const download = promisify(execFile);

const {archive, xtBios} = JSON.parse(readFileSync('brickwright-media.json'));
await Promise.all([archive, xtBios].map(async ref => {
    const failures = [];
    for (const url of [ref.url, ...(ref.mirrors ?? [])]) {
        let bytes;
        try {
            const result = await download('curl', ['-fsSL', '--max-time', '25', url], {encoding: 'buffer'});
            bytes = result.stdout;
            if (createHash('sha256').update(bytes).digest('hex') !== ref.sha256) {
                throw new Error('SHA-256 mismatch');
            }
        } catch (error) {
            failures.push(`${url}: ${error.message}`);
            continue;
        }
        writeFileSync(join(process.argv[2], ref.file), bytes);
        return;
    }
    throw new Error(`${ref.file} download failed: ${failures.join('; ')}`);
}));
JS
mv "$work/uhex.zip" "$work/xt-bios.bin" .
