#!/usr/bin/env bash
# SPDX-License-Identifier: BSD-3-Clause
set -euo pipefail

usage='Usage: build.sh <pico-logo checkout> <pico-sdk checkout> <Arm toolchain bin> <output directory>'
if [[ $# != 4 ]]; then printf '%s\n' "$usage" >&2; exit 2; fi
: "${BRICKWRIGHT_TREE:?Set BRICKWRIGHT_TREE to a checkout with locked dependencies installed}"

logo=$(cd "$1" && pwd -P)
sdk=$(cd "$2" && pwd -P)
arm_bin=$(cd "$3" && pwd -P)
brickwright=$(cd "$BRICKWRIGHT_TREE" && pwd -P)
logo_pin=8145b881791bbd1aec135d2a952a588e6a6f513d
sdk_pin=a1438dff1d38bd9c65dbd693f0e5db4b9ae91779

check_checkout() {
    local checkout=$1 pin=$2
    if [[ $(git -C "$checkout" rev-parse HEAD) != "$pin" || -n $(git -C "$checkout" status --porcelain --untracked-files=normal) ]]; then
        printf 'Use a clean checkout of %s at %s\n' "$checkout" "$pin" >&2
        exit 1
    fi
}
check_checkout "$logo" "$logo_pin"
check_checkout "$sdk" "$sdk_pin"
if [[ $("$arm_bin/arm-none-eabi-gcc" -dumpfullversion) != 14.2.1 ]]; then
    printf '%s\n' 'Use Arm GNU Toolchain 14.2.Rel1.' >&2
    exit 1
fi
if [[ $(picotool version | sed -n '1s/^picotool v\([^ ]*\).*/\1/p') != 2.3.1 ]]; then
    printf '%s\n' 'Use picotool 2.3.1.' >&2
    exit 1
fi

mkdir -p "$4"
output=$(cd "$4" && pwd -P)
cmake --preset host -S "$logo" -B "$output/host"
cmake --build "$output/host" --target logoc

build_guest() {
    local name=$1 source=$2
    cmake -S "$logo/examples/compiler/pico_uart" -B "$output/$name" -G Ninja \
        -DCMAKE_BUILD_TYPE=Release -DPICO_BOARD=pico \
        -DPICO_SDK_PATH="$sdk" -DPICO_TOOLCHAIN_PATH="$arm_bin" \
        -DLOGOC="$output/host/logoc" -DLOGO_SOURCE="$logo/$source"
    cmake --build "$output/$name"
}
build_guest hello examples/portable/hello.lgo
build_guest parcel logo/games/parcel
build_guest error tests/fixtures/compiler/pico-uart-error.lgo
BRICKWRIGHT_TREE="$brickwright" LOGO_PICO_ARTIFACTS="$output" node --test "$logo/tests/test_pico_uart.mjs"

node --input-type=module - "$output" <<'JS'
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

for (const [id, title] of [['hello', 'Pico Logo · Hello'], ['parcel', 'Pico Logo · Parcel']]) {
    const dir = join(process.argv[2], id);
    const url = 'logo_pico.uf2';
    const bytes = readFileSync(join(dir, url));
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const manifest = {title, machine: 'rp2040js', executionMode: 'functional', boot: true,
        program: {kind: 'uf2', console: 'uart0', lineEnding: 'lf'}, slots: {flash: {url, sha256}}};
    writeFileSync(join(dir, 'brickwright-media.json'), JSON.stringify(manifest, null, 2) + '\n');
    manifest.slots.flash.url = `data:application/octet-stream;base64,${bytes.toString('base64')}`;
    writeFileSync(join(dir, 'brickwright-local.json'), JSON.stringify(manifest, null, 2) + '\n');
}
JS

script_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
node "$script_dir/verify-manifests.mjs" "$output" "$brickwright"
