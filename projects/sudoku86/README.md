# Sudoku86 1.0.3

Open **Machines → 80386 → Sudoku86 1.0.3** in Brickwright. Select the
original Sudoku86 1.0.3 ZIP. Brickwright verifies it, downloads the pinned
FreeDOS floppy and CuteMouse package, and starts the game in Controller.
You can choose the official FreeDOS 1.4 Floppy Edition ZIP or its
`120m/x86BOOT.img` as a boot-media override.

Press **1–9** or click the digit selector. Left-click a square to enter the
digit. Right-click an empty square to toggle a pencil mark, or a filled square
to erase your entry. Press **F5** to save, **F7** to load, and **Esc** to exit.
**Save image** in Controller downloads the floppy with `SUDOKU86.SAV`.

Mateusz Viste’s release includes a BSD-2-Clause notice. Upstream identifies
Turbo C 2.0.1 as the toolchain for the original executable. The game archive
comes from the user. The session uses the 80386 AT profile for its PS/2 mouse
and displays the game's native 320×200 VGA output.

Media Lab supplies the unchanged [CuteMouse 2.1 beta 4 release](../dos-guest-media/cutemouse.zip).
Its executable matches the one used by the original lesson. The guest
floppy contains the executable and its COPYING notice.

[Sudoku86 archive](https://sourceforge.net/projects/sudoku86/files/v1.0.3/sudoku86.zip/download) · [FreeDOS 1.4](https://download.freedos.org/1.4/) · [CuteMouse](https://cutemouse.sourceforge.net/)

The Chromium replay launches from Machines, rejects a ZIP with the wrong
checksum, checks VGA output, enters a digit with the Controller mouse,
reads that move from the exported floppy, clears and restores it with F7,
and toggles full screen. [Brickwright browser check](https://github.com/CrispStrobe/brickwright/blob/36aff62bd5d8b0aae8536bb8b10b71e78f492b01/scripts/verify-sudoku86-machine.mjs)

## Headless save and reload check

The CLI check boots the pinned FreeDOS floppy on the 386 AT profile,
loads CuteMouse, and plays through the emulated keyboard and PS/2 mouse.
It checks the digit in the original 163-byte save file, cold boots the
exported floppy, then compares all 81 rendered cells after pressing F7.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --fetch --project sudoku86
```

The check uses the original publisher ZIP. The download stays local to the checkout.
