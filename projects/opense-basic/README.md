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

## Standard-speed TZX

The same original lesson can be packaged as a TZX with two standard-speed
data blocks. Use a bw-board checkout containing
[bw-board #846](https://github.com/CrispStrobe/bw-board/pull/846), then run:

```sh
projects/opense-basic/fetch.sh
BW_BOARD_DIR=/path/to/bw-board node projects/opense-basic/proof.mjs --tzx
```

The check uses the same tape slot, keyboard input, and video assertions as
the TAP proof. The ROM trap handles sequential standard-speed data. Turbo
loaders and tapes that depend on playback controls require a different
playback path. Brickwright's Machines row still needs the Board update
and a TZX file-picker option.

## Cold snapshot restore

Use a bw-board checkout containing
[bw-board #847](https://github.com/CrispStrobe/bw-board/pull/847):

```sh
projects/opense-basic/fetch.sh
BW_BOARD_DIR=/path/to/bw-board node projects/opense-basic/proof.mjs --snapshots
```

The check saves both a 48K SNA and a Z80 snapshot after the TAP lesson
runs. It mounts each snapshot alongside the verified ROM on a fresh
machine with no tape attached, compares the saved screen, lists the
program, and edits and runs it from the keyboard.

## Build a TAP from numbered BASIC source

The original [sum-of-squares lesson](sumsq.bas) is plain Sinclair BASIC.
The build script downloads only the public-domain C source of
[zmakebas v1.8.6](https://github.com/chris-y/zmakebas/blob/787890f4c0fa144cb95755ff927e9fc057e40f0d/zmakebas.c),
checks its SHA-256, then builds a native CLI and an ES-module WASM build.
The source is retained alongside the files it builds. The build uses a C
compiler, Emscripten, and Node.js. The WASM test runs in Node.

```sh
work=$(mktemp -d)
projects/opense-basic/build-tokenizer.sh "$work/tokenizer"
node projects/opense-basic/tokenizer-proof.mjs "$work/tokenizer"
projects/opense-basic/fetch.sh
BW_BOARD_DIR=/path/to/bw-board node projects/opense-basic/proof.mjs \
  --source-taps "$work/tokenizer/original.tap" "$work/tokenizer/edited.tap"
```

The tokenizer test compares native and WASM tape bytes for the original
source and the edit from `TO 5` to `TO 6`. It also checks the line-number
diagnostic, the absence of an output tape after failure, and recovery on
a fresh invocation. OpenSE BASIC reloads both files with `LOAD ""`, runs
them, and renders the output. The original prints 55 and 27.5. The edit
prints 91 and 45.5.

The check passed on Brickwright's Board pin
`b63701e58f47b949503a0779eb8453bab3262c91`. Emscripten 6.0.2 produced
105,516 bytes of JavaScript and WASM together on the test Mac. These
generated files are kept in the output directory. A dedicated Spectrum
BASIC profile in Brickwright's Code tab remains a separate integration.

## Download the verified tokenizer

The [tokenizer mirror](https://github.com/CrispStrobe/brickwright-media-lab/tree/47a3c1b39dc62170c144922eebc092089930fdf4/zmakebas-1.8.6)
contains the two runtime files, their hashes, the exact C source, and the
build recipe. Verify and run the published files without a native compiler
or Emscripten:

```sh
work=$(mktemp -d)
node projects/opense-basic/fetch-tokenizer.mjs "$work/tokenizer"
node projects/opense-basic/tokenizer-proof.mjs "$work/tokenizer" --downloaded
```

Media Lab CI runs this download check and verifies both TAP hashes, invalid
source rejection, and recovery with a fresh invocation.

The [media manifest](tokenizer-media.json) pins both sizes and SHA-256
values. GitHub serves both files with cross-origin fetch enabled. It
serves the module as plain text, so a browser consumer should fetch and
verify the JavaScript bytes before loading them as a JavaScript module.
Compile the verified WASM bytes and pass an `instantiateWasm` callback to
the module factory. This Emscripten build uses that callback to initialize
without making a second fetch for the binary.
