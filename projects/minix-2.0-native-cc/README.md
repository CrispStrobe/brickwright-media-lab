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
one build. The command-line app checks also returned 42 and 48 from separate boots.
Repeated writes stalled in the same guest session. A `sync` attempt after
a successful build stalled before disk capture, so reopening a written
disk and compiler-error recovery remain open.

QEMU 11.0.2 with the full publisher image, IDE and 64 MiB RAM also
compiled and ran the first program. In separate sessions, `sync` and a
second source write each failed to return within 40 seconds. This is the
IDE and memory setup in the [publisher’s QEMU script](https://github.com/davidgiven/minix2/blob/53fce25cc39d7692ed47f89a2b3a6c46f10c61a1/runqemu).

The compressed 5.6 MiB download comes from the [Minix 2 QD v1
release](https://github.com/davidgiven/minix2/releases/tag/v1), tagged at
[`53fce25`](https://github.com/davidgiven/minix2/tree/53fce25cc39d7692ed47f89a2b3a6c46f10c61a1).
The proof verifies the compressed and decompressed hashes. The 64 MiB release
image has 32 zero sectors past its active partition. The emulated ATA drive uses
all 131,040 sectors through the end of the partition, with a geometry of
130 cylinders, 16 heads and 63 sectors per track. All guest writes go into the
emulator's working copy.

## Boot the compiler disk in Brickwright

```sh
projects/minix-2.0-native-cc/fetch.sh
node projects/minix-2.0-native-cc/prepare.mjs minix204.img
```

Preparation verifies the publisher gzip and the decompressed disk, checks
the active partition, trims the 32 zero sectors, and preserves existing
output files. The raw disk is 67,092,480 bytes. Its SHA-256 is
`9a8c754f703e87422052d5e24e82bc59fb4379d72fdb53a3a8b6aeb85c7e2e39`.

Choose **Machines → 80386 → Boot a local DOSBox HDD**. Select
`minix204.img` and [minix204.conf](minix204.conf). Choose **Boot disk**,
then use the Controller screen to log in as `root`. The command-line
qualification used Brickwright’s local HDD route and the guest’s native
compiler.

Inside MINIX, run:

```sh
cd /tmp
echo 'int main() { return 6 * 7; }' > demo.c
cc demo.c -o demo && ./demo
echo $?
```

The program exits with 42. Start a fresh session from the prepared image
for each independent build.

Minix is BSD-3-Clause. The publisher identifies its native compiler as
ACKPACK, a modified ACK, and documents that its QD tree is incomplete.
The exact compiler build source and component terms need review before
distribution through the Machines catalog. This qualification fetches the
publisher image directly. Brickwright's existing Machines entry opens the
separate [Minix boot floppy](../minix-2.0/README.md).
[Upstream build notes](https://github.com/davidgiven/minix2/blob/53fce25cc39d7692ed47f89a2b3a6c46f10c61a1/README.md)
