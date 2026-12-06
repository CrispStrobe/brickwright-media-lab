# Compiled Logo on RP2040

The Media Lab build produces two importable Machines entries for the original
Raspberry Pi Pico. **Hello** prints a line over UART0 and exits. **Parcel** is
an interactive console puzzle. The compiler translates the original Logo
source to C99 and the Pico SDK links that C with the upstream UART host. Each
application runs once per reset.

## Download

Import [Hello](https://raw.githubusercontent.com/CrispStrobe/brickwright-media-lab/fa14267f8edbcad94b30d14cbf3aed9907ccebc4/projects/pico-logo-rp2040/hello.json) or [Parcel](https://raw.githubusercontent.com/CrispStrobe/brickwright-media-lab/fa14267f8edbcad94b30d14cbf3aed9907ccebc4/projects/pico-logo-rp2040/parcel.json) into Machines.
The manifests pin the downloadable UF2 files by SHA-256. The separate
[firmware publication](https://github.com/CrispStrobe/brickwright-media-lab/tree/fa14267f8edbcad94b30d14cbf3aed9907ccebc4/projects/pico-logo-rp2040)
includes the complete recipe and linked-runtime notices.

## Verify the published downloads

From the repository root, with the Board checkout used by Media Lab CI and
its locked dependencies installed, run:

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --project pico-logo-rp2040 --fetch
```

This checks the two published manifests against their firmware and boots both
UF2 files. The UART proof checks Hello’s exit and all four Parcel outcomes:
balanced, uneven, invalid input and end of input. The first run downloads
the published files. Omit `--fetch` to replay the same proof offline after
the files are present.

## Build and verify

Use Node.js 22 or later, CMake, Ninja, a host C/C++ toolchain, Arm GNU Toolchain
14.2.Rel1 and `picotool` 2.3.1 on `PATH`. Use an existing Brickwright checkout
with its locked packages installed. The build checks both source revisions.
The [upstream qualification record][qualification] gives the toolchain download
and its SHA-256.

```sh
git clone https://github.com/CrispStrobe/pico-logo.git
git -C pico-logo checkout 8145b881791bbd1aec135d2a952a588e6a6f513d
git clone --branch 2.2.0 https://github.com/raspberrypi/pico-sdk.git
BRICKWRIGHT_TREE=/path/to/brickwright projects/pico-logo-rp2040/build.sh \
  pico-logo pico-sdk /path/to/arm-gnu/bin ./pico-logo-media
```

The build checks the RP2040 UF2 family and flash contents against each linked
binary. It boots Hello, checks four Parcel transcripts with paced UART input,
checks a division-by-zero diagnostic with its source location, and rejects a
modified image at activation. A separate local HTTP check imports the generated
manifests through Brickwright's importer, fetches both relative UF2 files and
checks that the advertised digest rejects a modified image.

Two separate Apple Silicon build directories produced byte-identical UF2 and
manifest files with the pinned tools. Seven emulator tests passed against
[Brickwright `d1d4474d`][brickwright].

| RP2040 build | UF2 bytes | SHA-256 |
|---|---:|---|
| Hello | 36,864 | `01d393c4a20be8830b73c7d2a94b10facc8e039d26c2c3f7ff1eaa2212e8167c` |
| Parcel | 108,032 | `315b9d68aca4b1334ee21bd9616e19a63d00deb136fb08fddb586b13fe2f62a4` |
| Division-by-zero proof | 35,328 | `668dfca4714626d834f2bf25eaffe04b3819047964d829a8ff0839aaf0367470` |

## Import into Machines

Paste the contents of `hello/brickwright-local.json` or
`parcel/brickwright-local.json` into **Machines → Import** for a local import.
Each file embeds its firmware and checksum. To share the build over HTTP, serve
the corresponding `brickwright-media.json` alongside `logo_pico.uf2` and import
the manifest URL. For a cross-origin browser request the server must allow the
app's origin.

Run the entry and open the UART terminal in Controller. In Parcel, enter
`blue` or `gold` at each prompt. The UART uses 115200 baud, 8N1 with TX on GP0
and RX on GP1.

The proof covers the RP2040 emulator through Brickwright's import and activation
modules. A rendered Controller run, physical Pico, Pico 2 execution and an
editable Code profile have separate qualification work.

## Source and notices

[CrispLogo and its examples][logo] are MIT-licensed. [Pico SDK][sdk] is
BSD-3-Clause and the Arm GNU toolchain contributes its linked runtime libraries.
The [media publication](https://github.com/CrispStrobe/brickwright-media-lab/blob/fa14267f8edbcad94b30d14cbf3aed9907ccebc4/projects/pico-logo-rp2040/NOTICES.md) records the linked inputs and their notices.

[logo]: https://github.com/CrispStrobe/pico-logo/tree/8145b881791bbd1aec135d2a952a588e6a6f513d
[sdk]: https://github.com/raspberrypi/pico-sdk/tree/a1438dff1d38bd9c65dbd693f0e5db4b9ae91779
[qualification]: https://github.com/CrispStrobe/pico-logo/blob/8145b881791bbd1aec135d2a952a588e6a6f513d/docs/qualification/2026-12-05-generated-pico-uart.md
[brickwright]: https://github.com/CrispStrobe/brickwright/tree/d1d4474da0dfad5001f217a3ed19156aac3fac1a
