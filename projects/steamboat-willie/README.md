# Steamboat Willie on the Ben Eater 6502

The headless Media Lab proof assembles NormalLuser’s [GPL-3.0 decoder and
original SD image][upstream]. The source film is the 1928 Steamboat Willie,
which entered the U.S. public domain in 2024. The project downloads the
decoder, the original and Extra BW encodings, and the upstream license at
a fixed commit. The published files stay upstream.

Run from the Media Lab root with the CI-pinned Board checkout:

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --project steamboat-willie --fetch
```

This uses 64tass 1.60.3243 from `PATH` or `TASS64`. Omit `--fetch` to replay
with the same local files. The proof checks the decoder source, assembled
decoder and both SD images by SHA-256.

## Publication files

The Media Lab publication directory contains the two manifests, their shared
ROM and the corresponding source. The main proof rebuilds these files and
checks the entire publication against that fresh build. The two SD images
are served by their upstream publisher.

- [Original encoding](media/original.json)
- [Extra BW encoding](media/extra-bw.json)
- [Corresponding ROM source and build instructions](media/SOURCE.md)

## Build the Machines packages

After fetching, build both manifests and their common ROM into a new directory:

```sh
node projects/steamboat-willie/package.mjs /tmp/steamboat-machines
```

Serve the directory over HTTP. Import the URL of `original.json` or
`extra-bw.json` in Brickwright’s Machines dialog. These manifests use the
6502 SD attachment and the Board framebuffer-VSYNC support. Each fetches
its matching upstream SD image when run. Both declare a 100 × 64 Controller
display. The output directory includes the source and build instructions
for its ROM.

## Build the local ROM

After fetching, write the reset ROM to a new file:

```sh
node projects/steamboat-willie/build-rom.mjs /tmp/steamboat.rom
```

The 32 KiB ROM has SHA-256
`a6af41e1ce6d0fd2e892f1e840b42398dfbfb88fb9aa20ce8d81e08f460189b4`.
It copies the intact decoder into RAM at `$0300` and jumps there from the
65C02 reset path. The built ROM contains upstream GPL code and is generated
locally alongside the separately downloaded SD images.

The 5 MHz machine reads each SD image through the VIA. CS is PB5, MOSI is
PB3, MISO is PA0 and CA2 pulses the SPI clock. The ROM implements the
original VSYNC handler, `DEC $E2` and `RTI`. The decoder paints the
shared-RAM video window at `$2000–$3FFF`.

The test checks the full framebuffer at one, two and six seconds for each
encoding, then resets the same CPU and compares the visible intro to its
first run. It also checks that the decoder waits after its first screen clear
when VSYNC is disconnected.

The current Media Lab Board pin uses test-driven 60 Hz VSYNC. With
[the Board framebuffer-VSYNC candidate][board-vsync], qualify the machine’s
own VSYNC by running:

```sh
BW_BOARD_DIR=/path/to/bw-board node projects/steamboat-willie/proof.mjs --machine-vsync
```

Brickwright’s Machines launch still needs the Board update and SD attachment
alongside the ROM.

[board-vsync]: https://github.com/CrispStrobe/bw-board/pull/843

[upstream]: https://github.com/NormalLuser/Ben-Eater-Bad-Apple/tree/85bf2fb37f08fd592cc8c1c7c1f381521f108060
