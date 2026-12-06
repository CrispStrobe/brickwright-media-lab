# Paint an indexed tile in GrafX2 on DOS

Open **File → Machines → 80386 → GrafX2 2.2 (DOS)** and click **Run** to use the pinned Media Lab packages. You can also supply the FreeDOS boot media and the four packages below. Run opens the editor in the 320 × 200 VGA Controller with an original 24 × 24 tile and a 16-color palette. The title bar can expand the display to full screen. The starter artwork is original BSD-3-Clause Brickwright code.

Use the crosshair inside the guest to paint on the small tile at the upper left. Select a foreground color from the palette beneath the drawing area. Right-click the disk icon in the GrafX2 toolbar and confirm the overwrite to save the current file. Click **TILE.BMP** in Controller to download it. **Save image** downloads the writable floppy. To continue in a fresh session, select your saved BMP in the same Machines entry before running it.

The import accepts bottom-up, uncompressed 8-bit Windows BMPs of up to 256 × 256 pixels. The tested workflow uses the original DOS port in VGA mode on the virtual 80386 AT. The boot floppy holds the artwork. A generated FAT16 disk holds the editor, skins, font, and dependencies in their DOS directories. The guest uses software x87 and CuteMouse in PS/2 mode.

## Packages

- [FreeDOS 1.4 Floppy Edition](https://download.freedos.org/1.4/FD14-FloppyEdition.zip) or its original `120m/x86BOOT.img`.
- [GrafX2 DOS 2.2 ZIP](https://raw.githubusercontent.com/deverac/grafx2-dos/4258bdd7dd527b33cb0f4a7486642587af122d59/dist/grafx2.zip), SHA-256 `31c678629ca647a951decda1aa3b39337dd1c9bc40270c2de778b001bb0d8096`. The executable and classic skin and font come from this archive. The guest config supplies DOS short names for both. [Source, component notices, and GPL version 2 grant](https://github.com/deverac/grafx2-dos/tree/4258bdd7dd527b33cb0f4a7486642587af122d59)
- [CWSDPMI 7a FreeDOS ZIP](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/tools/cwsdpmi.zip), SHA-256 `6ae65336f780e54dee889b5ac865992cf72738717aff5565ef84ccba3459e141`. The guest uses the ring-0 executable with paging disabled and includes its notice.
- [DJGPP 2.05 ZIP](https://www.delorie.com/pub/djgpp/current/v2/djdev205.zip), SHA-256 `4557dfb6c161d326680ae5fa71f0098ac49425a1b11b90a020b83162eb705dda`. The guest includes the x87 emulator and both package copying notices.
- [CuteMouse 2.1 beta 4 ZIP](https://cutemouse.sourceforge.net/download/cutemouse21b4.zip), SHA-256 `1d7f04687bafe20d9313db56d15c9df870c055dc63548aa91488e13dd741d50e`. The guest includes the driver and its GPL version 2 notice.

## Controller check

```sh
node scripts/verify-grafx2-machine.mjs http://127.0.0.1:8765/ x86BOOT.img grafx2.zip cwsdpmi.zip djdev205.zip cutemouse21b4.zip
```

The probe starts the lesson through Machines and selects a palette color with the guest mouse. It checks that a mouse stroke changes the tile, that the downloaded BMP matches the file on the exported floppy, and that a new session shows the saved pixels. The Bochs BIOS waits on port `$61` while DOS GrafX2 polls for input. The functional 386 board supplies that signal from emulated time.

## Headless FreeDOS check

From the repository root, use Node.js and unzip with the Board checkout used
by Media Lab CI.

```sh
BW_BOARD_DIR=/path/to/bw-board node projects/grafx2-dos/proof-vga.mjs
```

The check uses PS/2 input to select a palette color and paint on the tile.
Right-clicking the disk icon opens the overwrite confirmation. The BMP is saved to the emulated floppy after confirmation. A fresh FreeDOS boot opens
that floppy and compares the rendered tile with the edited display.
