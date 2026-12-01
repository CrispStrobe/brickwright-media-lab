#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
set -euo pipefail

: "${BW_BOARD_DIR:?Set BW_BOARD_DIR to the pinned bw-board checkout}"
board=$(cd "$BW_BOARD_DIR" && pwd)
revision=eeb7b415dbcb12cc362d0783e41c3d1f44066b17
work=$(mktemp -d "${TMPDIR:-/tmp}/bw-xv6.XXXXXX")
if [[ -n ${XV6_SRC:-} ]]; then
    source_dir=$(cd "$XV6_SRC" && pwd)
else
    source_dir="$work/source"
    git init -q "$source_dir"
    git -C "$source_dir" fetch -q --depth 1 https://github.com/mit-pdos/xv6-public.git "$revision"
    git -C "$source_dir" switch -q --detach FETCH_HEAD
fi
if [[ $(git -C "$source_dir" rev-parse HEAD) != "$revision" ]]; then
    printf 'Expected xv6 source at %s\n' "$revision" >&2
    exit 1
fi

if [[ $(uname -s) == Darwin ]]; then
    llvm="${LLVM_BIN:-$(brew --prefix llvm)/bin}"
    lld="${LLD:-ld.lld}"
    mkdir "$work/disks"
    git -C "$source_dir" archive "$revision" | tar -xf - -C "$work/disks"
    cd "$work/disks"
    python3 - <<'PY'
from pathlib import Path

def replace_once(name, before, after):
    file = Path(name)
    source = file.read_text()
    if source.count(before) != 1:
        raise SystemExit(f"Unexpected {name} in the pinned source")
    file.write_text(source.replace(before, after))

replace_once("memlayout.h", "#define PHYSTOP 0xE000000", "#define PHYSTOP 0x400000")
replace_once("Makefile", "$(CFLAGS) -fno-pic -O -nostdinc", "$(CFLAGS) -fno-pic -Oz -nostdinc")
replace_once("Makefile",
    "\t$(LD) $(LDFLAGS) -T kernel.ld -o kernel entry.o $(OBJS) -b binary initcode entryother",
    "\t$(OBJCOPY) -I binary -O elf32-i386 -B i386 initcode initcode-bin.o\n"
    "\t$(OBJCOPY) -I binary -O elf32-i386 -B i386 entryother entryother-bin.o\n"
    "\t$(LD) $(LDFLAGS) -T kernel.ld -o kernel entry.o $(OBJS) initcode-bin.o entryother-bin.o")
PY
    make -j2 TOOLPREFIX=llvm- QEMU=true "CC=$llvm/clang --target=i386-unknown-none-elf" "LD=$lld" \
        'LDFLAGS=-m elf_i386' 'ASFLAGS=-m32 -gdwarf-2' "OBJCOPY=$llvm/llvm-objcopy" \
        "OBJDUMP=$llvm/llvm-objdump" \
        'CFLAGS=-fno-pic -fno-builtin -fno-strict-aliasing -O2 -Wall -MD -march=i386 -fno-omit-frame-pointer -fno-stack-protector -fno-pie -ffreestanding -Wno-error=incompatible-function-pointer-types' \
        xv6.img fs.img >&2
else
    XV6_SRC="$source_dir" XV6_STOCK_OUT="$work/disks" XV6_PHYSTOP=0x400000 \
        node "$board/scripts/build-xv6-stock-4m.mjs" >&2
fi
printf '%s\n' "$work/disks"
