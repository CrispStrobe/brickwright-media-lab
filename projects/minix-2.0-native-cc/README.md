# Native C on Minix 2.0.4

This qualification uses the Minix 2 QD hard disk on the functional 386 AT
with the same LGPL Bochs BIOS and VGABios used for the Minix floppy.
The hard disk already contains the native `cc` driver, compiler passes,
linker, C headers and libraries. The proof sends keystrokes through the
emulated 8042 and reads the resulting VGA text.

```sh
projects/minix-2.0-native-cc/fetch.sh
BW_BOARD_DIR=/path/to/bw-board node projects/minix-2.0-native-cc/proof.mjs
```

The guest builds a short C program and reports exit code 42. A second
boot of the original disk types the same program with a different multiplier
and checks for exit code 48. Run with `--original` or `--edited` to check just
one build. A separate attempt to edit the source via `sed` on the already used
guest disk stalled. Rebuilding twice on one disk, compiler-error recovery and
reopening a written disk remain open.

The compressed 5.6 MiB download comes from the [Minix 2 QD v1
release](https://github.com/davidgiven/minix2/releases/tag/v1), tagged at
[`53fce25`](https://github.com/davidgiven/minix2/tree/53fce25cc39d7692ed47f89a2b3a6c46f10c61a1).
The proof verifies the compressed and decompressed hashes. The 64 MiB release
image has 32 zero sectors past its active partition. The emulated ATA drive uses
all 131,040 sectors through the end of the partition, with a geometry of
130 cylinders, 16 heads and 63 sectors per track. All guest writes go into the
emulator's working copy.

Minix is BSD-3-Clause. The publisher identifies its native compiler as
ACKPACK, a modified ACK, and documents that its QD tree is incomplete.
The exact compiler build source and component terms need review before
distribution through the Machines catalog. This qualification fetches the
publisher image directly. Brickwright's existing Machines entry opens the
separate [Minix boot floppy](../minix-2.0/README.md).
[Upstream build notes](https://github.com/davidgiven/minix2/blob/53fce25cc39d7692ed47f89a2b3a6c46f10c61a1/README.md)
