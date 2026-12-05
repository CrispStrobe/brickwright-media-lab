#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
base='https://raw.githubusercontent.com/NormalLuser/Ben-Eater-Bad-Apple/85bf2fb37f08fd592cc8c1c7c1f381521f108060'
sums="$PWD/SHA256SUMS"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
curl -fsSL --max-time 60 "$base/SteamboatWillieDecode.asm" -o "$work/decoder.asm"
curl -fsSL --max-time 60 "$base/SteamboatWillieOrg.bin" -o "$work/steamboat-org.bin"
curl -fsSL --max-time 60 "$base/SteamboatWillieExtraBW.bin" -o "$work/steamboat-extra-bw.bin"
curl -fsSL --max-time 60 "$base/LICENSE" -o "$work/LICENSE"
(cd "$work" && shasum -a 256 -c "$sums")
for artifact in decoder.asm steamboat-org.bin steamboat-extra-bw.bin LICENSE; do
    mv "$work/$artifact" "$artifact"
done
