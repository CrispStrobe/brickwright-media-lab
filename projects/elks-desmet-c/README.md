# DeSmet C on ELKS 0.9.2

The PC/XT builds and runs a small C program inside ELKS using the native
C88 compiler, GEN88 code generator, ASM88 assembler, and LINK88 linker.
The proof drives the guest keyboard, changes the calculation from
`6 * 7` to `6 * 8`, and rebuilds on the same floppy. It syncs the edit,
checks the saved C file byte for byte, and cold boots the saved floppy
to verify that ELKS rebuilds the edited program and prints `48` again.
The fresh guest then rejects invalid C and removes the old executable.

```sh
projects/elks-desmet-c/fetch.sh
BW_BOARD_DIR=/path/to/bw-board node projects/elks-desmet-c/proof.mjs
```

Add `--write-floppy output.img` to save a clean work floppy after the proof
passes. On boot it runs the sample once and opens a shell. Edit `/demo.c`
and run `sh /bwbuild` to compile again.

In Brickwright, the **DeSmet C on ELKS** Machines entry can prepare a work
floppy from the two release images or reopen a prepared or saved floppy.
The C listing opens in Code and the guest runs in Controller. The headless
check covers the compiler, keyboard, and floppy path.

The proof uses the same bw-board pin as [Media Lab CI](../../.github/workflows/verify.yml).
It assembles a work floppy in memory from the upstream ELKS FAT12 release
and four unmodified tools extracted from the upstream FAT16 release. ELKS
lowercases FAT short names on lookup, so the work floppy gives the two
compiler temporary files case-preserving VFAT entries. The generator keeps
those entries across builds. The sample uses a small project-owned
8086 startup and `write` shim to exercise the ELKS system calls. The full
DeSmet C standard library and larger, multi-file programs remain unqualified.
An undeclared identifier returns a compiler error. An incomplete function
declaration exhausted the emulator instruction budget without a diagnostic.

The stock FAT floppy and hard disk are SHA-256 pinned in [fetch.sh](fetch.sh).
ELKS is GPL-2.0 and the DeSmet compiler tools are GPL-2.0-or-later.
The release build clones the [DCC source repository](https://github.com/ghaerr/dcc)
but supplies no exact DCC revision for its compiled tools. The qualification
fetches from the original publisher. A reproducible build of the toolchain
from pinned source remains open. [ELKS release](https://github.com/ghaerr/elks/releases/tag/v0.9.2)
