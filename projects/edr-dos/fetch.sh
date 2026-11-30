#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

manifest_field() {
    node -p "require('./brickwright-media.json').$1"
}
archive=$(manifest_field slots.releaseZip)
digest=$(manifest_field release.sha256)
url=$(manifest_field release.url)
if [[ -f "$archive" ]] && printf '%s  %s\n' "$digest" "$archive" | shasum -a 256 -c --status; then
    exit 0
fi
curl --fail --location --retry 2 --output "$archive.part" \
    "$url"
printf '%s  %s\n' "$digest" "$archive.part" | shasum -a 256 -c -
mv "$archive.part" "$archive"
