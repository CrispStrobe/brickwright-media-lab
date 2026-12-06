# WDe 1.1 FAT12 lab

Open **File → Machines → 80386 → WDe 1.1 (FAT12)** in Brickwright. Click **Run** to download the pinned FreeDOS floppy and WDe archive. You can also supply the official FreeDOS 1.4 Floppy Edition ZIP (or its 1.2 MB `120m/x86BOOT.img`) and the original WDe package. Controller opens the real-mode disk editor with a full-screen toggle. The guest starts with `WDE -m LAB.IMG` and sees an original 64 KiB FAT12 volume.

1. Observe the boot sector at sector 0. Its OEM field reads `BRICKWRT`.
2. Press Page Down three times to inspect the root directory in sector 3. The `SAMPLE.TXT` entry starts at cluster 2. Press Enter to follow it to sector 5.
3. Press Tab for ASCII editing. Replace `B` at the start of the file with `C`. The hex pane changes from `42` to `43`.
4. Press F7 to write the sector and Enter to dismiss the confirmation. Press Escape and Y to exit WDe. Use **Save image** in Controller to download the updated FreeDOS floppy.
5. Boot the downloaded floppy from **Machines → 80386 → FreeDOS VGA**. Reopen the sample as above and check that it starts with `CRICKWRIGHT FAT LAB`.

## Media and source

- [FreeDOS 1.4 Floppy Edition](https://download.freedos.org/1.4/FD14-FloppyEdition.zip). The `120m/x86BOOT.img` member has SHA-256 `03df6088be016e57a6c44275f5bb9ab0244db71de1360957fd76ba83243b6a77`.
- [FreeDOS WDe 1.1 package](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/disk/wde.zip). ZIP SHA-256 `fde5e1469b3bf7c4aa70b4a91e620bbb9c512425075063752eaf923a8626f353`. Brickwright reads `BIN/WDE.COM` and `DOC/WDE/LICENSE.TXT` from the selected ZIP in the browser.
- [WDe 1.1 source and license](https://github.com/Baron-von-Riedesel/WDe/blob/f54e084571ec193e26f70031f798f619f9f9ba7a/readme.txt). WDe grants GPL version 2. The corresponding source ZIP in the FreeDOS package has SHA-256 `678bedf38964362a88460f526d76af29a4e319f4c418a52bf54640c637db7b26`. WDeX is a separate DPMI program.
- Brickwright generates a fresh `LAB.IMG` for each lesson launch. The source for the sample volume is `overlay/scratch-gui/src/lib/bw-machines/wde-dos.js` in Brickwright under BSD-3-Clause. Media Lab hosts the [WDe executable and corresponding source](../dos-guest-media/tools/README.md) and the [FreeDOS boot floppy](../dos-guest-media/README.md).

## Reproduce

```sh
node scripts/verify-wde-machine.mjs http://127.0.0.1:8765/ path/to/120m/x86BOOT.img path/to/wde.zip
```

The Chromium probe reads the displayed text and checks the rendered rows in Controller. It follows the directory entry, modifies the sample with the guest keyboard, independently reads the nested FAT12 volume from the exported floppy, and reopens it in WDe after booting the export.

## Headless FreeDOS check

From the Media Lab root, use Node.js and unzip with the Board checkout used
by Media Lab CI.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --project wde-fat12
```

The check renders the 80-by-50 guest menu, navigates to sector 5 and edits
the first sample byte. It checks that typing leaves the disk unchanged and
that F7 changes exactly one byte across the nested 64 KiB volume. A fresh
FreeDOS boot reopens the exported sample through WDe.
