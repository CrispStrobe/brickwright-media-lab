#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
set -euo pipefail
cd "$(dirname "$0")"

fetch() {
    local file="$1" url="$2" sha="$3"
    if [[ -f "$file" ]] && printf '%s  %s\n' "$sha" "$file" | shasum -a 256 -c --status; then
        return
    fi
    curl --fail --location --retry 2 --retry-max-time 30 --max-time 60 --output "$file.part" "$url"
    printf '%s  %s\n' "$sha" "$file.part" | shasum -a 256 -c -
    mv "$file.part" "$file"
}

fetch inform6-source.tar.gz https://codeload.github.com/DavidKinder/Inform6/tar.gz/973a81bebcbd613578b1cc6a1b23a009fe06abd8 \
    3f6823cc9d770d6d8ab9a080aeeb7f9e7be526c6c08836a5971e0e7622f5a265
fetch punyinform-source.tar.gz https://codeload.github.com/johanberntsson/PunyInform/tar.gz/936bd12b3583ddd6e80fb45100d1d00a60cf211d \
    e2a6eeeb3d02fed557a65b64752720897b4b5bef7ba03d44a12abff30da61f35
fetch frotz-source.tar.xz https://deb.debian.org/debian/pool/main/f/frotz/frotz_2.55+dfsg.orig.tar.xz \
    95dd776d7e2b7b0283b21bb8c41c20ffb12249d9d913f619481bc06abbc3c6a4
