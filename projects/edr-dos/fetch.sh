#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

archive=edrdos_20260309_image.zip
digest=9476b59dc44c2418257f085211eb2b714b9dd74dc100dad6473952dd69d338fd
if [[ -f "$archive" ]] && printf '%s  %s\n' "$digest" "$archive" | shasum -a 256 -c --status; then
    exit 0
fi
curl --fail --location --retry 2 --output "$archive.part" \
    "https://github.com/SvarDOS/edrdos/releases/download/v20260309/$archive"
printf '%s  %s\n' "$digest" "$archive.part" | shasum -a 256 -c -
mv "$archive.part" "$archive"
