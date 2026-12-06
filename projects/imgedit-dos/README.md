# Edit a sprite with ImgEdit on DOS

Open **File → Machines → 80386 → ImgEdit (DOS)**. Click **Run**.
With machine downloads enabled, Brickwright fetches the pinned FreeDOS 1.4 boot floppy,
[ImgEdit ZIP](imgedit.zip) and [CuteMouse driver and source package](../dos-guest-media/README.md).
The original packages can also be supplied locally.
In a restricted build, supply all three files. The 386 opens a 320 × 200 VGA editor with an original 24 × 24 indexed bitmap, `DOT.BMP`.

1. Move the Controller mouse into the large grid on the left and click a pixel. The small preview on the right shows the result.
2. Press **Alt+S**, or choose **File → Save** inside ImgEdit. Wait for the filename to return to its saved state.
3. Click **Save image** in Controller to download the floppy. Boot it from **Machines → 80386 → FreeDOS VGA** to reopen the bitmap and see the edited pixel.

The mouse uses relative motion, as it would on this PC. Follow the DOS arrow inside the display.

## Packages and source

- [FreeDOS 1.4 Floppy Edition](https://download.freedos.org/1.4/FD14-FloppyEdition.zip)
- [FreeDOS ImgEdit ZIP](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/apps/imgedit.zip), SHA-256 `5bde6fa30f2922f0b7a31c946839f502f5234815584e376f6b5af0c9c026f9a3`. The guest uses the unchanged `BIN/IMGEDIT.EXE` from the 2024-08-06 alpha. The package’s `SOURCE/IMGEDIT/SOURCES.ZIP` includes its license, build instructions, fonts, translations and Pascal source. Its SHA-256 is `5e8910b7a4a09a7dd5936b43451ec433da9c1cf2de6994e08569f29d2c7b03e4`. [ImgEdit BSD-3-Clause source grant](https://gitlab.com/DangerApps/imgedit/-/blob/main/LICENSE)
- [CuteMouse 2.1 beta 4 ZIP](https://cutemouse.sourceforge.net/download/cutemouse21b4.zip), SHA-256 `1d7f04687bafe20d9313db56d15c9df870c055dc63548aa91488e13dd741d50e`. The guest uses `bin/ctmouse.exe` with `/P` for PS/2 and retains the package’s GPL version 2 notice. [CuteMouse project](https://cutemouse.sourceforge.net/)
- The build instructions identify Danger Engine and Turbo Pascal 7. The hosted ZIP is the unmodified FreeDOS distribution and retains the original [BSD-3-Clause notice](LICENSE) from its source archive. It contains no compiler or separate compiler package. This lesson runs the release executable from the selected archive. The starter bitmap is original BSD-3-Clause code in `overlay/scratch-gui/src/lib/bw-machines/imgedit-dos.js` in Brickwright. [Danger Engine source](https://gitlab.com/DangerApps/danger)

## Reproduce the Controller check

```sh
node scripts/verify-imgedit-machine.mjs http://127.0.0.1:8765/ --hosted imgedit.zip
```

The probe drives the guest mouse and save shortcut, reads the bitmap from the exported FAT floppy, decodes it, and boots the exported image to check the edit in the guest preview. The saved BMP contains exactly one newly painted pixel. The starter uses mid-gray from the guest VGA palette so its existing pixels survive the round trip unchanged.

## Headless FreeDOS check

From the Media Lab root, run the verifier with Node.js, unzip, and the Board
checkout used by Media Lab CI.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --project imgedit-dos
```

The check boots the published FreeDOS floppy on the 386 AT, loads CuteMouse
and paints through the PS/2 mouse. It waits for the save to finish before
exporting the floppy. It decodes the saved RLE8 bitmap and compares it with
the starter, then boots a fresh AT to check that the edit appears in the
preview.
