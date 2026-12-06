# Bad Apple on the Ben Eater 6502

[Upstream decoder and encoded clip][upstream]. The decoder is GPL-3.0.
The animation has separate rights history. This project fetches the clip
from its publisher for local verification. See [Steamboat Willie][willie]
for a project based on a U.S. public-domain film.

The upstream `BadApple37FPS.bin` contains Intel HEX text. The 5 MHz 65C02
starts at `$1800` and reads the SD image through the VIA. CS is PB5,
MOSI is PB3, MISO is PA0 and CA2 pulses the SPI clock. The setup models the
original loader session by setting DDRB to `$FF`. A shared-RAM framebuffer
observes writes at `$2000–$3FFF` and exposes 100 × 64 visible pixels with
a 128-byte row stride.

From the Media Lab root, run the proof with the Board checkout used by CI:

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --project ben-eater-bad-apple --fetch
```

The fetch pins the decoder, SD image and upstream license by SHA-256.
The proof checks SD stream progress, framebuffer bus writes and full
framebuffer digests at four observations over the first six seconds of
guest time. A blank card reaches SPI streaming with a black framebuffer
at the 1.5-second observation. Omit `--fetch` to replay the same proof with
the local downloads. This covers the functional decoder and storage path
headlessly.

[upstream]: https://github.com/NormalLuser/Ben-Eater-Bad-Apple/tree/85bf2fb37f08fd592cc8c1c7c1f381521f108060
[willie]: ../steamboat-willie/
