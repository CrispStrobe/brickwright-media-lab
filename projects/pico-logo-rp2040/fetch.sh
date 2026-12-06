#!/usr/bin/env bash
# SPDX-License-Identifier: BSD-3-Clause
set -euo pipefail
cd "$(dirname "$0")"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
base='https://raw.githubusercontent.com/CrispStrobe/brickwright-media-lab/fa14267f8edbcad94b30d14cbf3aed9907ccebc4/projects/pico-logo-rp2040'
for artifact in hello.json hello.uf2 parcel.json parcel.uf2; do
    curl -fsSL --max-time 60 "$base/$artifact" -o "$work/$artifact"
done
(cd "$work" && shasum -a 256 -c <<'HASHES'
01d393c4a20be8830b73c7d2a94b10facc8e039d26c2c3f7ff1eaa2212e8167c  hello.uf2
315b9d68aca4b1334ee21bd9616e19a63d00deb136fb08fddb586b13fe2f62a4  parcel.uf2
HASHES
)
for artifact in hello.json hello.uf2 parcel.json parcel.uf2; do
    mv "$work/$artifact" "$artifact"
done
