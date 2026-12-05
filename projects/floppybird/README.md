# Floppy Bird on the 386 AT

Mihail Szabolcs published this bootable x86 game in 2014. The manifest
downloads the publisher's exact 1.44 MB floppy and verifies its SHA-256.
The short boot program is 8,704 bytes and the remainder is zero padding.
The manifest links the publisher's MIT license. This repository contains the
launcher and verification code. [Author's account](https://mihail.co/2023/01/01/freedos-floppy-bird/)

Import [`brickwright-media.json`](brickwright-media.json) in Machines. Click
the Controller screen and press Space to play. Backspace changes the
background on the title screen.

Run the guest proof with a Board checkout at
[`17e4db8`](https://github.com/CrispStrobe/bw-board/tree/17e4db8b3bfe3171a1571e184f84c8033642ce71).

```sh
BW_BOARD_DIR=/path/to/bw-board node projects/floppybird/proof.mjs
```

For repeatable CLI checks, fetch the verified floppy into the project cache
once and reuse it offline.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --fetch --project floppybird
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --project floppybird
```

You can also pass a local `floppybird.img` to `proof.mjs`. The proof checks the
production VGA renderer at 320 × 200, Backspace palette change, Space to
start, return to title after losing, and another round. The DOS `.COM` build,
speaker audio, and strict 8086 execution remain unqualified here.
