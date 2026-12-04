# Pulse Panel for CHIP-8

The original [Octo source](pulse-panel.8o) draws a small marker. Press **D** or
**Right Arrow** in the offline player to send CHIP-8 key **9**. The marker
moves, and the delay and sound timers count down together. Holding the key
moves the marker once. Release it before moving again.

The [53-byte ROM](pulse-panel.ch8) loads at `0x200` and uses the base CHIP-8
instruction set, a 64 × 32 monochrome display, a hexadecimal keypad, and 60 Hz
timers. Each move draws the old sprite again to erase it with XOR. Register
`v4` keeps the collision flag from that draw. The lesson keeps every draw
within the display and uses the draw-at-vblank scheduling option.

## Play offline

Download [pulse-panel.html](pulse-panel.html) using GitHub’s **Download raw file** button
and open the saved HTML file. It contains the original program, its assembled
ROM, the Octo player and both MIT notices. It needs no network connection.
The [media manifest](brickwright-media.json) records the file’s SHA-256.

## Rebuild or verify the player

Run from the Media Lab repository root with Node, a C compiler and `tar`.
Choose a new path for the standalone HTML file.

```sh
projects/chip8-octo/fetch.sh
node projects/chip8-octo/proof.mjs --check-player
node projects/chip8-octo/proof.mjs --html /tmp/pulse-panel.html
```

Open the HTML file in a browser. It includes the player, ROM and notices and
runs offline. Reload it to reset the registers, keys and timers.

To replay the browser check, run
`node /path/to/media-lab/projects/chip8-octo/browser-proof.mjs /tmp/pulse-panel.html`
from a checkout with Playwright installed. Set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to the shared Chromium executable.
The probe opens the export offline and checks rendered pixels, both keyboard
controls, timer expiry and reload.

## Change and verify

In the source, change `v0 += 8` to `v0 += 4` and the last sprite row from
`0xA0` to `0xF0`. The marker now moves half as far and its base is four
pixels wide. The proof makes those edits in a temporary file. It checks that
Octo and C-Octo emit identical bytes for each source, then drives both ROMs
through the C-Octo interpreter and checks every framebuffer pixel, the XOR
flag, key transitions, both timers and reset. Invalid source must return an
error and emit no ROM bytes. C-Octo can leave an empty output file on error.

The sample and rehearsal code are [MIT](LICENSE). The two pinned upstream
tools are also MIT. Their archive digests are in [fetch.sh](fetch.sh), and the
offline player embeds the web Octo and sample notices. The timers and canvas
are qualified for this lesson. Other ROMs, SCHIP/XO-CHIP, audible sound and
Brickwright's Controller integration need separate checks.
[Web Octo source](https://github.com/JohnEarnest/Octo/tree/76f816c8e36891478e1caf5209d85a95d16a38dc)
[C-Octo source](https://github.com/JohnEarnest/c-octo/tree/102994e6166236045a067efa930a88532510e03e)

## Build the headless runtime

With the two pinned source archives downloaded by `fetch.sh`, run:

```sh
node projects/chip8-octo/proof.mjs --check-runtime
EMCC=/path/to/emcc-6.0.2 node projects/chip8-octo/proof.mjs --check-runtime-bytes
node projects/chip8-octo/proof.mjs --wasm /tmp/chip8-runtime.wasm
```

This optional build uses Emscripten. The runtime exposes independent WebAssembly
instances with no host imports. It runs the base 64 × 32 Pulse Panel profile.
The published build uses Emscripten 6.0.2 and is 14,265 bytes. Use
`--check-runtime-bytes` to require byte-for-byte agreement with that build.
Use `--check-runtime` to check behavior with a different compiler version.
Both checks run the original and edited ROMs, compare every pixel across moves,
and verify the keypad, collision flag, timers, reset, and isolated registers.

A host copies the ROM to `chip8_rom_buffer()` and calls `chip8_load(length)`.
The ROM must contain 1–3,584 bytes. Use `chip8_key(number, pressed)` for the
16 hexadecimal keys. Call `chip8_frame()` at 60 Hz. A successful frame returns 1,
and an unsupported instruction returns −1. Read 2,048 row-major monochrome bytes
from `chip8_pixels()`. `chip8_delay()` and `chip8_sound()` return the remaining
timer ticks. Reload the ROM to reset the instance. The Controller can supply its
own renderer, keyboard mapping, and scheduling through these calls.

The proof builds the module in a temporary directory. The explicit `--wasm`
command exports a local file after verification. The C-Octo source and MIT
notice are available in the checksum-pinned archive fetched by `fetch.sh`.
