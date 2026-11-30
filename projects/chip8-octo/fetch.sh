#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

fetch() {
    local file="$1" repo="$2" revision="$3" digest="$4"
    if [[ -f "$file" ]] && printf '%s  %s\n' "$digest" "$file" | shasum -a 256 -c --status; then
        return
    fi
    curl --fail --location --retry 2 --output "$file.part" \
        "https://codeload.github.com/JohnEarnest/$repo/tar.gz/$revision"
    printf '%s  %s\n' "$digest" "$file.part" | shasum -a 256 -c -
    mv "$file.part" "$file"
}
fetch octo-source.tar.gz Octo 76f816c8e36891478e1caf5209d85a95d16a38dc c065ae77891678c7b0dfaae613bff49b791fe372a7091ae0a6f3d55076009bf1
fetch c-octo-source.tar.gz c-octo 102994e6166236045a067efa930a88532510e03e e160d02a05071bbd5a0d9b180ca9e5680be817f458a95e3af055749163f068ed
