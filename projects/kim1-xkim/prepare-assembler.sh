#!/usr/bin/env bash
# SPDX-License-Identifier: BSD-3-Clause
# Build the pinned AS65-compatible assembler into a caller-owned directory.
set -euo pipefail

if [[ $# != 1 ]]; then
    echo "Usage: $0 ASSEMBLER_OUTPUT_DIRECTORY" >&2
    exit 2
fi
mkdir -p "$1"
output=$(cd "$1" && pwd -P)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

host="$(uname -s):$(uname -m)"
if [[ -n ${ZIG:-} ]]; then
    zig=$(command -v "$ZIG")
    zig="$(cd "$(dirname "$zig")" && pwd -P)/$(basename "$zig")"
else
    case "$host" in
        Darwin:arm64)
            platform=aarch64-macos
            sha=75f1bc7a1e9852f17ec9a0c1895f767c4ec56d46bc8a834920eece1d0359dd8d
            ;;
        Linux:x86_64)
            platform=x86_64-linux
            sha=3581863e3cbcfd0fce0efc682ce7e9e93da96668a977791d356a26d2a7e9b17a
            ;;
        *)
            echo 'Set ZIG to your local Zig 0.17 compiler on this platform.' >&2
            exit 2
            ;;
    esac
    curl -fsSL --retry 2 --max-time 120 \
        "https://ziglang.org/download/0.17.1/zig-$platform-0.17.1.tar.xz" -o "$work/zig.tar.xz"
    printf '%s  %s\n' "$sha" "$work/zig.tar.xz" | shasum -a 256 -c - >&2
    mkdir "$work/zig"
    tar -xJf "$work/zig.tar.xz" --strip-components=1 -C "$work/zig"
    zig="$work/zig/zig"
fi

revision=f29675b868c945e5f339a77d308e31a59375e9ab
git init -q "$work/source"
git -C "$work/source" fetch -q --depth=1 https://tangled.org/jcollie.dev/aigrette65 "$revision" >&2
git -C "$work/source" checkout -q --detach FETCH_HEAD
test "$(git -C "$work/source" rev-parse HEAD)" = "$revision"
if [[ "$host" == Linux:x86_64 ]]; then
    # Compile the pinned executable's module graph directly. Building Zig's
    # build runner and LLVM output can exhaust the time budget on a cold host.
    version=$(sed -nE 's/^[[:space:]]*\.version[[:space:]]*=[[:space:]]*"([0-9A-Za-z.+-]+)",?[[:space:]]*$/\1/p' "$work/source/build.zig.zon")
    if [[ -z "$version" ]]; then
        echo 'Could not read the pinned aigrette65 version.' >&2
        exit 1
    fi
    printf 'pub const version: []const u8 = "%s";\n' "$version" > "$work/source/build_info.zig"
    (
        cd "$work/source"
        "$zig" build-exe -fno-llvm -fno-lld -O Debug \
            --dep aigrette65 -Mroot=src/main.zig \
            --dep build_info -Maigrette65=src/root.zig -Mbuild_info=build_info.zig \
            "-femit-bin=$work/aigrette65"
    ) >&2
    binary="$work/aigrette65"
else
    (cd "$work/source" && "$zig" build --prefix "$work/staged" -Doptimize=ReleaseSafe -j2) >&2
    binary="$work/staged/bin/aigrette65"
fi
install -m 755 "$binary" "$output/aigrette65"
printf '%s\n' "$output/aigrette65"
