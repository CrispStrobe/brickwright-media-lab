#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
base='https://raw.githubusercontent.com/NormalLuser/Ben-Eater-Bad-Apple/85bf2fb37f08fd592cc8c1c7c1f381521f108060'
sums="$PWD/SHA256SUMS"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
# The upstream .bin is Intel HEX text.
curl -fsSL --max-time 60 "$base/BadApple37FPS.bin" -o "$work/player.hex"
curl -fsSL --max-time 60 "$base/BApple-Intro-Single-SD.bin" -o "$work/sd-image.bin"
curl -fsSL --max-time 60 "$base/LICENSE" -o "$work/LICENSE"
(cd "$work" && shasum -a 256 -c "$sums")
for file in player.hex sd-image.bin LICENSE; do
    mv "$work/$file" "$file"
done
