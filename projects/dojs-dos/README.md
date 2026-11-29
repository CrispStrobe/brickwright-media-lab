# Draw and save a VGA frame with DOjS

Open **File → Machines → 80386 → DOjS 1.14 (DOS)**. Select the official FreeDOS 1.4 Floppy Edition ZIP or its 1.2 MB `120m/x86BOOT.img`, the original DOjS DOS ZIP, and the DJGPP 2.05 ZIP.

1. In Code, change `var squareX = 32;` to `var squareX = 88;` and click **Run DOjS**. The 386 boots FreeDOS and starts the sketch. A green square appears at the edited position.
2. Focus the screen in Controller. Press **Space** to move the square and save `A:\FRAME.BMP`. Press **Esc** to return to DOS.
3. Click **FRAME.BMP** in Controller to download the image. **Save image** preserves the BMP and the edited `SKETCH.JS` on a copy of the floppy.

The original sketch uses a 320 × 240, 8-bit VGA screen. `Setup` programs green into DAC entry 10, `Loop` draws with palette indices, and `Input` responds to Space. The pinned VGA renderer reads the four planes using the active CRTC start address and applies the DAC pixel mask. With hardware floating point disabled, QEMU showed the same 32 × 32 square and position change. The saved BMP contained palette index 10 at the moved square. Chromium verified the Code edit, the 320 × 240 frame, keyboard input in full screen, return to DOS and a direct BMP download byte-for-byte against the floppy export.

## Packages and licenses

- [FreeDOS 1.4 Floppy Edition](https://download.freedos.org/1.4/FD14-FloppyEdition.zip).
- [DOjS 1.14.0 DOS ZIP](https://github.com/SuperIlu/DOjS/releases/download/v1.140/dojs-1.14.0.zip), SHA-256 `0a61ec4f843d7ac0aa21364610999acea49a8ee500e7d9e16849f1175ab41e49`. The app reads the executable, the release's `CWSDPMI.EXE`, the notices and five startup modules. The MIT core, ISC MuJS, Allegro and other components keep their individual terms. The exact binary is supplied locally. [Release source and notices](https://github.com/SuperIlu/DOjS/blob/1f67c1a3c907c8136301138f5992b0b44e1d8574/LICENSE)
- [DJGPP 2.05 development kit](https://www.delorie.com/pub/djgpp/current/v2/djdev205.zip), SHA-256 `4557dfb6c161d326680ae5fa71f0098ac49425a1b11b90a020b83162eb705dda`. This supplies `EMU387.DXE` and its notices. [Software coprocessor setup](https://delorie.delorie.com/djgpp/v2faq/faq11_1.html)
- The original sketch in Brickwright's `dojs-dos.js` is BSD-3-Clause. The lesson uses the native DOjS drawing API. p5 examples, extra fonts, audio, networking and 3D graphics remain outside the qualified setup.

## Reproduce

```sh
node scripts/verify-dojs-machine.mjs http://127.0.0.1:8765/ x86BOOT.img dojs-1.14.0.zip djdev205.zip
```

## Source-built VGA profile

The publisher's original executable links the Glide import library and the
3dfx implementation. The publisher's binary and source ZIPs also carry
noncommercial example assets. This profile builds a new executable from
[DOjS v1.140 source](https://github.com/SuperIlu/DOjS/tree/1f67c1a3c907c8136301138f5992b0b44e1d8574)
with the [VGA patch](vga.patch) and [build rules](Makefile.vga).

The build links DOjS, MuJS, Allegro 4.2.2, zip/miniz, INI and DJGPP's
runtime. The source preparation selects these sources and retains their
licenses. The three startup files are `jsboot/func.js`, `jsboot/color.js`
and `jsboot/file.js`. The patch removes Glide, networking, VGM and
native dynamic extensions. VGA mode selection, palette writes, keyboard input
and bitmap export still use the same DOjS interfaces as the lesson.

The guest package uses the FreeDOS CWSDPMI 7a extender. Its copying notice
comes with the binary, and the [shared Media Lab runtime archive](../dos-guest-media/cwsdpmi.zip)
contains its corresponding source and build rules. The shared
[EMU387 runtime](../dos-guest-media/emu387.zip) supplies software floating
point under the original DJGPP terms. The boot disk comes from the [same media
set](../dos-guest-media/README.md).

To prepare the selected source and build a candidate, put the
[GCC 12.2.0 DJGPP toolchain](https://github.com/andrewwutw/build-djgpp/releases/tag/v3.4)
and GNU Make on PATH. Run this command from this directory with the publisher
input ZIPs. The script checks the SHA-256 of each input before use.

```sh
python3 prepare-vga.py DOjS-v1140-source.zip cwsdpmi.zip djdev205.zip OUTPUT_DIRECTORY
```

The command writes the guest ZIP, its corresponding source ZIP and a checksum
manifest. Qualification requires the VGA square, its movement on Space and
`FRAME.BMP` output from the candidate binary.
