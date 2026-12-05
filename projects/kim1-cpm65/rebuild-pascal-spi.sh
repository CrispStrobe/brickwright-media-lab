#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
set -euo pipefail

if [[ $# != 3 ]]; then
    printf 'Usage: %s CPM65_SOURCE LLVM_MOS_BIN NEW_OUTPUT_DIR\n' "$0" >&2
    exit 2
fi
project=$(cd "$(dirname "$0")" && pwd)
source_tree=$(cd "$1" && pwd)
sdk_bin=$(cd "$2" && pwd)
destination="$(cd "$(dirname "$3")" && pwd)/$(basename "$3")"
if [[ -e "$destination" ]]; then
    printf 'Output path already exists: %s\n' "$destination" >&2
    exit 2
fi
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT

make_command=make
if command -v gmake >/dev/null; then make_command=gmake; fi
compiler="\"$sdk_bin/mos-cpm65-clang\""
if [[ $(uname -s) == Darwin && $(uname -m) == arm64 ]]; then
    # The arm64 tool uses a host-specific ELF symbol size for MOS ELF data.
    export BW_CPM65_SDK_BIN="$sdk_bin"
    cat > "$work/elftocpm65" <<'WRAPPER'
#!/bin/sh
set -eu
exec arch -x86_64 "$BW_CPM65_SDK_BIN/elftocpm65" "$@"
WRAPPER
    chmod +x "$work/elftocpm65"
    compiler+=" -B\"$work\""
fi

"$make_command" -C "$source_tree" MAKEFLAGS=-j2 PROGRESSINFO=1 LLVM="$sdk_bin" "CC6502=$compiler" \
    third_party/pascal-m/+pint third_party/pascal-m/+loader third_party/pascal-m/+pasc-obp \
    tools/cpmemu/+cpmemu src/+ccp src/bdos/+bdos src/arch/kim-1/+bios-sdcard \
    src/arch/kim-1/boot/+bootsd.bin cpmfs/+hello_pas_cpm

obj="$source_tree/.obj"
pascal="$obj/third_party/pascal-m"
# Native getopt implementations can stop after the first positional argument.
"$obj/tools/cpmemu/+cpmemu/cpmemu" "-pA=$pascal/+pasc-obp" "-pB=$work" \
    "$pascal/+loader/loader" a:out.obp b:pasc.obb

mv "$work/pasc.obb" "$work/PASC.OBB"
cp "$pascal/+loader/loader" "$work/PLOAD.COM"
cp "$pascal/+pint/pint" "$work/PINT.COM"
cp "$obj/src/+ccp/ccp" "$work/CCP.SYS"
cp "$obj/src/bdos/+bdos/bdos" "$work/BDOS.SYS"
cp "$obj/cpmfs/+hello_pas_cpm/cpmfs/+hello_pas_cpm.txt" "$work/HELLO.PAS"
cp "$obj/src/arch/kim-1/+bios-sdcard/bios-sdcard" "$work/bios-sdcard.bin"
cp "$obj/src/arch/kim-1/boot/+bootsd.bin/bootsd.bin" "$work/bootsd.bin"

# Emit the KIM monitor's MOS Technologies paper tape at $0200. Match the
# 24-byte records written by the publisher's srec_cat invocation.
python3 - "$work" <<'PY'
from pathlib import Path
import sys

root = Path(sys.argv[1])
boot = (root / "bootsd.bin").read_bytes()
count = 0
with (root / "bootsd.pap").open("wb") as tape:
    for offset in range(0, len(boot), 24):
        row = boot[offset:offset + 24]
        packet = bytes([len(row)]) + (0x0200 + offset).to_bytes(2, "big") + row
        tape.write(b";" + (packet + sum(packet).to_bytes(2, "big")).hex().upper().encode("ascii") + b"\n")
        count += 1
    end = count.to_bytes(2, "big")
    tape.write(f";00{count:04X}{sum(end):04X}\n".encode("ascii"))
PY

(cd "$work" && shasum -a 256 -c "$project/PASCAL-SPI-SHA256SUMS")
mkdir "$destination"
while read -r _ name; do
    cp "$work/$name" "$destination/$name"
done < "$project/PASCAL-SPI-SHA256SUMS"
