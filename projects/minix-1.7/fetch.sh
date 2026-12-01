#!/usr/bin/env bash
# Verify the publisher archive, the uncompressed floppy and the source notice.
set -euo pipefail
cd "$(dirname "$0")"

manifest_field() {
    node -p "require('./brickwright-media.json').$1"
}

check() {
    if ! printf '%s  %s\n' "$1" "$2" | shasum -a 256 -c --status; then
        printf 'Checksum mismatch for %s\n' "$2" >&2
        return 1
    fi
}

archive=$(manifest_field release.archive)
archive_sha=$(manifest_field release.sha256)
image=$(manifest_field slots.floppy.url)
image_sha=$(manifest_field slots.floppy.sha256)
license_sha=$(manifest_field release.licenseSha256)

scratch=$(mktemp -d .minix-fetch.XXXXXX)
trap 'rm -rf -- "$scratch"' EXIT
if [[ -f "$archive" ]]; then
    check "$archive_sha" "$archive"
    source_archive="$archive"
else
    source_archive="$scratch/$archive"
    curl -fsSL --retry 2 -o "$source_archive" "$(manifest_field release.url)"
    check "$archive_sha" "$source_archive"
fi
if [[ -f "$image" ]]; then
    check "$image_sha" "$image"
    gzip -dc "$source_archive" | cmp - "$image"
else
    gzip -dc "$source_archive" > "$scratch/$image"
    check "$image_sha" "$scratch/$image"
fi
if [[ -f LICENSE ]]; then
    check "$license_sha" LICENSE
else
    curl -fsSL --retry 2 -o "$scratch/LICENSE" "$(manifest_field release.licenseUrl)"
    check "$license_sha" "$scratch/LICENSE"
fi
for file in "$archive" "$image" LICENSE; do
    if [[ -f "$scratch/$file" ]]; then mv -n "$scratch/$file" "$file"; fi
done
check "$archive_sha" "$archive"
check "$image_sha" "$image"
check "$license_sha" LICENSE
printf 'Verified %s for the MINIX 1.7.5 PC/XT boot.\n' "$image"
