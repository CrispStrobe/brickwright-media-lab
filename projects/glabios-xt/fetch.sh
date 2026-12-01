#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

manifest_field() {
    node -p "require('./brickwright-media.json').$1"
}
rom=$(manifest_field slots.bios)
digest=$(manifest_field release.sha256)
if [[ -f "$rom" ]] && printf '%s  %s\n' "$digest" "$rom" | shasum -a 256 -c --status; then
    exit 0
fi
curl --fail --location --retry 2 --output "$rom.part" "$(manifest_field release.url)"
printf '%s  %s\n' "$digest" "$rom.part" | shasum -a 256 -c -
mv "$rom.part" "$rom"
