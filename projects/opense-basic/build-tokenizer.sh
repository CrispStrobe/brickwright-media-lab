#!/usr/bin/env bash
# SPDX-License-Identifier: BSD-3-Clause
set -euo pipefail

if [[ $# != 1 || -e "$1" || -L "$1" ]]; then
    echo "Usage: $0 NEW_OUTPUT_DIRECTORY" >&2
    exit 2
fi

stage=$(mktemp -d "${1%/}.XXXXXX")
trap 'if [[ -d "$stage" ]]; then rm -r "$stage"; fi' EXIT
revision=787890f4c0fa144cb95755ff927e9fc057e40f0d
curl -fsSL --max-time 45 "https://raw.githubusercontent.com/chris-y/zmakebas/$revision/zmakebas.c" -o "$stage/zmakebas.c"
node --input-type=module - "$stage/zmakebas.c" <<'JS'
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const digest = createHash('sha256').update(readFileSync(process.argv[2])).digest('hex');
assert.equal(digest, 'c08ed945592ba618c6f9ae6d4f9d0554d3498852b6250b0034c8ba6380886c11', 'zmakebas source SHA-256');
JS

(
    cd "$stage"
    "${CC:-cc}" -O2 -Wno-pointer-sign -DHAVE_GETOPT zmakebas.c -lm -o zmakebas
    "${EMCC:-emcc}" -Os -Wno-pointer-sign -DHAVE_GETOPT zmakebas.c -lm \
        -sMODULARIZE -sEXPORT_ES6 -sENVIRONMENT=web,worker,node \
        -sINVOKE_RUN=0 -sEXPORTED_RUNTIME_METHODS=FS,callMain -o zmakebas.mjs
)

mv "$stage" "${1%/}"
