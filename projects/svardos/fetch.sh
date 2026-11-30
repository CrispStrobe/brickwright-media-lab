#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

release_values="$(node -e '
const data = require("./brickwright-media.json");
console.log(data.slots.releaseZip, data.release.url, data.release.sha256);
')"
read -r archive url digest <<< "$release_values"
verify() { printf '%s  %s\n' "$digest" "$1" | shasum -a 256 -c --status; }
if [[ -f "$archive" ]] && verify "$archive"; then
    exit 0
fi

tmp="$(mktemp "./${archive}.XXXXXX")"
trap 'rm -f "$tmp"' EXIT
curl --fail --location --retry 2 --max-time 30 --max-filesize 2097152 --output "$tmp" "$url"
verify "$tmp"
mv -f "$tmp" "$archive"
