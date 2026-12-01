#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
set -euo pipefail
cd "$(dirname "$0")"

fetch() {
    local file="$1" url="$2" sha="$3"
    if [[ -f "$file" ]] && printf '%s  %s\n' "$sha" "$file" | shasum -a 256 -c --status; then
        return
    fi
    curl --fail --location --retry 2 --max-time 60 --output "$file.part" "$url"
    printf '%s  %s\n' "$sha" "$file.part" | shasum -a 256 -c -
    mv "$file.part" "$file"
}

fetch inform6-source.tar.gz https://codeload.github.com/DavidKinder/Inform6/tar.gz/973a81bebcbd613578b1cc6a1b23a009fe06abd8 \
    3f6823cc9d770d6d8ab9a080aeeb7f9e7be526c6c08836a5971e0e7622f5a265
fetch punyinform-source.tar.gz https://codeload.github.com/johanberntsson/PunyInform/tar.gz/936bd12b3583ddd6e80fb45100d1d00a60cf211d \
    e2a6eeeb3d02fed557a65b64752720897b4b5bef7ba03d44a12abff30da61f35
fetch frotz-source.tar.gz https://gitlab.com/DavidGriffith/frotz/-/archive/2.55/frotz-2.55.tar.gz \
    a8c4c4d79a2aa9b39e0efbbd3e0803f1dc5ef36f75f2c2945e295d190575eb09
