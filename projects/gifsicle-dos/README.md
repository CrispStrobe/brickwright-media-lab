# Build an animation with gifsicle on DOS

Open **File → Machines → 80386 → gifsicle 1.92a (DOS)**. Select the FreeDOS 1.4 Floppy Edition ZIP (or its 1.2 MB `120m/x86BOOT.img`), the FreeDOS gifsicle ZIP and the FreeDOS CWSDPMI ZIP. Click **Run** and wait for `DEMO.GIF ready` in Controller. On the 386 emulator, the first run can take several minutes. Use **Save image** to download the floppy containing your animation.

The two supplied 24 × 16 frames show an amber block moving to the right. The first frame lasts 80 ms and the second lasts 240 ms. The loop repeats indefinitely. gifsicle optimizes the result without changing how the two frames look.

At the FreeDOS prompt, change the delays and choose a new output filename to compare the results.

```dos
GIFSICLE --delay=8 ONE.GIF --delay=24 TWO.GIF --optimize=2 --loopcount=0 --output=DEMO.GIF
DIR DEMO.GIF
```

## Packages and source

- [FreeDOS 1.4 Floppy Edition](https://download.freedos.org/1.4/FD14-FloppyEdition.zip)
- [FreeDOS gifsicle ZIP](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/util/gifsicle.zip), SHA-256 `c4e3b58aa8cfce6c71784a46ce121a1de0e22420efff769b5c01a3dc1a4f6485`. Uses the unchanged `UTIL/GIFSICLE/gifsicle.exe` member. The package contains the DOS source, build notes and COPYING. [gifsicle 1.92 source and GPL v2 notice](https://github.com/kohler/gifsicle/blob/v1.92/README.md)
- [FreeDOS CWSDPMI ZIP](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/tools/cwsdpmi.zip), SHA-256 `6ae65336f780e54dee889b5ac865992cf72738717aff5565ef84ccba3459e141`. The unmodified `BIN/CWSDPR0.EXE` member runs under the filename `CWSDPMI.EXE` with swapping disabled. The package contains source and its verbatim copyright notice. [FreeDOS package metadata](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/html/en/tools/cwsdpmi/20250318.2/index.html)
- The original frames are generated from the assets in `overlay/scratch-gui/src/lib/bw-machines/gifsicle-dos.js` in Brickwright under BSD-3-Clause. The DOS binaries and their tools remain in the user-supplied archives.

## Verification

Run the browser probe from Brickwright.

```sh
node scripts/verify-gifsicle-machine.mjs http://127.0.0.1:8765/ x86BOOT.img gifsicle.zip cwsdpmi.zip
```

Run the headless check from the Media Lab root with Node.js, unzip, and the
Board checkout used in Media Lab CI.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --project gifsicle-dos
```

The check uses the hosted FreeDOS floppy, gifsicle and CWSDPMI archives.
It compares the first animation against the independently decoded QEMU
reference. A second build changes the delays to 120 ms and 320 ms. The
check compares the GIF bytes to confirm that the palette, frames and loop
setting are preserved, then boots the exported floppy and lists the result
from FreeDOS.

The QEMU TCG control ran the same guest command on a 4 MiB PC profile. Pillow confirmed two 24 × 16 frames, 80 ms and 240 ms delays, the expected block locations and infinite repetition. The generated GIF SHA-256 was `29f6167ade16e505a515196aa9f52484c9dd4a8beed15e0f3d0ad0b134700c12`.

The same prepared floppy booted through Brickwright’s FreeDOS VGA action. The Controller entered `DIR DEMO.GIF` and exported the floppy. Chromium independently decoded the generated image and matched both frame durations and pixel positions.
