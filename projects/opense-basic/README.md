# OpenSE BASIC 3.2.1 on ZX Spectrum 48K

OpenSE BASIC is a replacement system ROM. The Media Lab check fetches the
Debian package, verifies its SHA-256, and extracts the unmodified 16 KiB
ROM and its copyright file. The firmware remains a download.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --fetch --project opense-basic
```

The check boots the Spectrum 48K, types `PRINT 6*7` through the emulated
keyboard matrix, and verifies `42`. It enters `LOAD ""` to load and run a
project-owned BASIC program from two standard TAP blocks. It then edits
the loaded program, runs it again, and checks the output in bitmap RAM
and the rendered ULA frame. The tape check uses the standard ROM loader
trap.

For a local Spectrum setup, run `projects/opense-basic/fetch.sh` and use
the resulting `opense.rom` as the **System ROM**. The project manifest
provides the 48K machine and display configuration. The headless check
covers the Board target and media loader. The Machines catalog entry and
installed-app launch remain open.

Debian records the upstream ROM as **GPL-2.0-or-later OR CC-BY-SA-3.0**.
The fetch keeps the Debian copyright file beside the ROM. The manifest
pins the corresponding upstream source archive and the binary package
independently. [Debian package](https://packages.debian.org/bookworm/opense-basic) · [Copyright and licences](https://metadata.ftp-master.debian.org/changelogs/main/o/opense-basic/opense-basic_3.2.1-1_copyright) · [Upstream](https://zxdesign.itch.io/opense)

## Download mirror

The Media Lab serves the 16 KiB ROM from the commit-pinned
[media mirror](https://github.com/CrispStrobe/brickwright-media-lab/tree/d748cf144b6c19a9817094d688b3c0f20e50f431/opense-basic).
The [raw ROM](https://raw.githubusercontent.com/CrispStrobe/brickwright-media-lab/d748cf144b6c19a9817094d688b3c0f20e50f431/opense-basic/opense.rom)
supports cross-origin fetches. Consumers should check its size and SHA-256
against the manifest before booting. The mirror also hosts the original
source archive, the Debian build recipe and patches, the Debian copyright
notice, and the complete GPL v2 text. The ROM is redistributed under
GPL-2.0-or-later.

To reproduce the mirror files from the pinned upstream downloads:

```sh
projects/opense-basic/stage-media.sh /path/to/new/output-directory
cd /path/to/new/output-directory
shasum -a 256 -c SHA256SUMS
```
