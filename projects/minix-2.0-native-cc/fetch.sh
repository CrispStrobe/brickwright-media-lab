#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
archive=hd-64MB.img.gz
sha=aa88c11e433016b41e9fe1cd98ce852addc7163fae63e916b1bff37b9edf1358
if [[ -f "$archive" ]] && printf '%s  %s\n' "$sha" "$archive" | shasum -a 256 -c --status; then
    exit 0
fi
curl --fail --location --retry 2 --output "$archive.part" \
    "https://github.com/davidgiven/minix2/releases/download/v1/$archive"
printf '%s  %s\n' "$sha" "$archive.part" | shasum -a 256 -c -
mv "$archive.part" "$archive"
