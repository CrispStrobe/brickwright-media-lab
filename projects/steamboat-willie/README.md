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

The decoder starts at `$0300` on a 5 MHz 65C02 and streams each
image through SPI on the VIA. CS is PB5, MOSI is PB3, MISO is PA0 and CA2
pulses the SPI clock. The headless harness supplies the VGA card’s 60 Hz
VSYNC pulses to NMI, with the original handler behavior `DEC $E2` and
`RTI`. The decoder paints the shared-RAM video window at `$2000–$3FFF`.

At one, two and six seconds of guest time the proof checks the bus write
counts and complete framebuffer digests against recorded snapshots.
Disconnecting VSYNC leaves the decoder waiting after its first screen clear.
Both encodings pass on the functional emulator and produce distinct
framebuffer snapshots at six seconds. A Brickwright Controller launch
needs separate qualification.

[upstream]: https://github.com/NormalLuser/Ben-Eater-Bad-Apple/tree/85bf2fb37f08fd592cc8c1c7c1f381521f108060
