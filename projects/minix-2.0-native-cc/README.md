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
one build.

Run the recovery check against the
[qualified 386 engine revision](https://github.com/CrispStrobe/bw-board/tree/0daa6e54de3c6007f772acfdabf2e8addbaafcd4).

```sh
BW_BOARD_DIR=/path/to/bw-board node projects/minix-2.0-native-cc/proof.mjs --recover
```

In the same guest boot, native `cc` returned 1 for malformed C, compiled the
corrected source, and ran the resulting executable to exit status 48. The
proof observes the compiler’s nonzero exit status and the corrected program’s
exit status through the guest keyboard and text console.

The [MINIX native C workflow](../../.github/workflows/minix-native-c.yml)
checks the publisher image, both fresh-boot builds, and compiler recovery
when this project changes.

The orderly shutdown workflow also passed on QEMU 11.0.2 with the full
publisher image, IDE and 64 MiB RAM. Later compiler output could scroll beyond
the first 25 text rows, so the project proof and the Brickwright CLI check all
51 complete rows of the first console page. Earlier `sync` and
unclean-shutdown recovery stalls were separate observations.
[QEMU and CLI observations](https://github.com/CrispStrobe/brickwright/pull/2259)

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

The program exits with 42.

## Save and reopen a Controller disk

The [Brickwright build used in the MINIX proof](https://github.com/CrispStrobe/brickwright/tree/9ef9ac35405351b341f8c35cc2ae4b99f59d9079)
provides a **MINIX 2.0.4 · native C** entry under **Machines → 80386**. Select
the original `hd-64MB.img.gz` and choose **Run**. Log in as `root` in
Controller and run the commands above with `cd /` so MINIX preserves the
source and executable across startup.

1. Run `shutdown -h now` and wait for the boot monitor prompt.
2. Choose **Save image** in Controller to download `minix204-session.img`.
3. Open the information panel for **MINIX 2.0.4 · native C** in Machines and
   choose the downloaded file in **Open saved MINIX disk**. The disk boots
   when selected.
4. Log in again, run `cd / && cat demo.c`, then run `./demo` and `echo $?`.
   The saved executable returns 42.

The hosted Controller run verified that **Save image** refuses while the
guest is running, then verified the download and fresh boot. The CLI
`persisted` case additionally changed the multiplier to 8, rebuilt the
program on the reopened disk, and observed exit 48.
[Hosted Controller proof](https://github.com/CrispStrobe/brickwright/actions/runs/47389799552) · [CLI verifier](https://github.com/CrispStrobe/brickwright/blob/9ef9ac35405351b341f8c35cc2ae4b99f59d9079/scripts/verify-minix-native-cc.mjs)

Minix is BSD-3-Clause. The publisher identifies its native compiler as
ACKPACK, a modified ACK, and documents that its QD tree is incomplete.
The exact compiler build source and component terms need review before
redistribution. The native C route uses the original publisher archive.
The separate [Minix boot floppy](../minix-2.0/README.md) remains available.
[Upstream build notes](https://github.com/davidgiven/minix2/blob/53fce25cc39d7692ed47f89a2b3a6c46f10c61a1/README.md)
