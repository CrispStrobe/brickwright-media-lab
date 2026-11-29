# CP/M-65 on KIM-1

## Minimal SPI SD download

The [40 KiB SPI archive](spi-minimal.zip) contains the paper-tape loader and a
32 MiB SD disk with the CP/M-65 boot track, CCP.SYS, BDOS.SYS and HELLO.ASM.
The archive includes the BSD-2-Clause notice from the
[pinned CP/M-65 source](https://github.com/davidgiven/cpm65/tree/ff7f5f938607195c562e53f0a4558086aab4663a).
The SPI driver credits Eduardo Casino, Ryan Roth and George Foot. The remaining
disk space is clear for your own files.

To rebuild, use the pinned upstream `kim-1-sdcard.zip` and the `LICENSE` file
from that source revision, then run
`python3 prepare-spi.py kim-1-sdcard.zip LICENSE spi-minimal.zip`.
The recipe verifies both inputs and copies only the boot track and the allocated
blocks and directory entries for the three named files. The [manifest](spi-minimal.json)
records the archive size and SHA-256.

Run `BW_BOARD_DIR=/path/to/bw-board node proof.mjs --spi-minimal` to boot the
archive on the KIM-1 emulator and check `DIR` and `TYPE HELLO.ASM` through TTY.

## Original archives

Run `./fetch.sh` to fetch and verify the three pinned archives from the
[CP/M-65 upstream dev release](https://github.com/davidgiven/cpm65/releases/tag/dev).
The project uses BSD-2-Clause for CP/M-65 itself. The release builds also collect
third-party guest utilities, each with its own terms. The script fetches from
upstream so Media Lab does not redistribute that collection. SHA-256 pins guard
against a moving development release.

In Machines, under KIM-1, choose CP/M-65 and the drive matching the
original upstream ZIP. Use the local ZIP chooser to boot it with the bundled
Brickwright ROM, then use `DIR` in Controller. The ZIP stays in the current
session.

For manual setup in the Circuits KIM-1 panel, select the Brickwright ROM and TTY. Use a
programmable memory map with RAM in $0400–$16FF and $2000–$FFF9, or use the
expanded-RAM option. Mount `spi.raw` with SD (SPI), or `corsham.dsk` with Corsham
(DSK), or `k1013.imd` in K-1013 drive A. Import the matching paper tape and send `0200 G` through the terminal.

`BW_BOARD_DIR=/path/to/bw-board node proof.mjs` boots all three discs and verifies the
CP/M banner, the guest directory listing from `DIR`, and return to the prompt.
Use a Brickwright ROM with the fixed serial-delay entries at $1ED4 and $1EEB.
