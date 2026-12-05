#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
staging=$(mktemp -d .cowgol-fetch.XXXXXX)
trap 'rm -rf "$staging"' EXIT
disk_url=$(node -p "require('./brickwright-media.json').release.url")
receipt_url=$(node -p "require('./brickwright-media.json').release.receiptUrl")
curl -fLsS --retry 2 --max-time 60 "$disk_url" -o "$staging/bbct.ssd"
curl -fLsS --retry 2 --max-time 60 "$receipt_url" -o "$staging/bbc-disk.json"
node proof.mjs "$staging"
mv "$staging/bbct.ssd" "$staging/bbc-disk.json" .
