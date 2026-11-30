#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
base='https://github.com/ghaerr/elks/releases/download/v0.9.2'
fetch() {
    local file="$1" digest="$2"
    if ! printf '%s  %s\n' "$digest" "$file" | shasum -a 256 -c --status; then
        curl --fail --location --retry 2 --output "$file.part" "$base/$file"
        printf '%s  %s\n' "$digest" "$file.part" | shasum -a 256 -c -
        mv "$file.part" "$file"
    fi
}
fetch fd1440-fat.img 637a1d07ac1b18c7e8fafbf64911ceaa5864a37c60e23878d498534ccaae366b
fetch hd32-fat.img d588b4e1ef7eb023270bcb5e1e9b0362cba968fb42098456a7bd2c4fb9f5817d
