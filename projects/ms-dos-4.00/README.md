# Microsoft MS-DOS 4.00 on PC/XT and 386 AT

The [360 KiB boot floppy](msdos40.img) contains the mainstream 4.00 boot
sector, `IO.SYS`, `MSDOS.SYS`, `COMMAND.COM` and a short `AUTOEXEC.BAT`.
It reaches the `A>` prompt and prints `MS-DOS Version 4.00`. The startup
batch file runs `VER` and skips the interactive date and time setup.
The [Multitasking MS-DOS beta](../ms-dos/README.md) is a separate image.

The board proof boots the image on the PC/XT with the bw-board BIOS, runs
`VER` and `DIR`, writes a file, verifies its FAT12 bytes and reads it after
a fresh boot of the written floppy.

The [1.44 MB boot floppy](msdos40-at.img) uses the same DOS binaries. In
Brickwright, select it under **Machines → 80386 → FreeDOS VGA (named 386
profile) → Floppy** and choose **Boot FreeDOS VGA**. The proof exercises the
app's named board profile with the bundled BIOS pair. It boots to `A>`,
writes a file, captures the floppy, and reads the file after reopening the
capture. The installed GUI still needs an end-to-end check.

```sh
BW_BOARD_DIR=/path/to/bw-board node projects/ms-dos-4.00/proof.mjs
```

## Rebuild the image

The build uses the pinned Microsoft/IBM 4.00 tree and the DOS tools
included with it. It stages the source with CRLF line endings and CP437
text. Legacy high bytes are preserved where they were never converted to
UTF-8. Replacement characters go to spaces, and unsupported Unicode
characters go to question marks. NMAKE builds the messages, mapper, boot
sector, BIOS, kernel and command interpreter. The image builder lays out
the system files first on a 40 × 2 × 9 FAT12 disk.

```sh
curl -fL https://codeload.github.com/microsoft/MS-DOS/tar.gz/2d04cacc5322951f187bb17e017c12920ac8ebe2 -o microsoft.tar.gz
DOSBOX_X=/path/to/dosbox-x BW_BOARD_DIR=/path/to/bw-board \
  projects/ms-dos-4.00/build.sh microsoft.tar.gz rebuilt.img
cmp projects/ms-dos-4.00/msdos40.img rebuilt.img
```

To reproduce and test the AT floppy, use the ROM files
`BIOS-bochs-legacy` and `vgabios-lgpl.bin` in bw-board's `roms/free-at-bios`
directory. The proof checks both firmware hashes and the generated floppy
hash.

```sh
DOSBOX_X=/path/to/dosbox-x BW_BOARD_DIR=/path/to/bw-board \
  projects/ms-dos-4.00/build.sh microsoft.tar.gz at.img 1440
BW_BOARD_DIR=/path/to/bw-board node projects/ms-dos-4.00/proof.mjs at.img
cmp projects/ms-dos-4.00/msdos40-at.img at.img
```

Run the named profile proof with bw-board
[`a233ca5`](https://github.com/CrispStrobe/bw-board/tree/a233ca5a6034610e56df6785d3145dc473ed8d50)
and its dependencies installed.

```sh
BW_BOARD_DIR=/path/to/bw-board node projects/ms-dos-4.00/proof.mjs projects/ms-dos-4.00/msdos40-at.img --named-at
```

The recipe was run with DOSBox-X 2026.10.01 on macOS. It checks the original
source archive hash and refuses to overwrite an existing image. The floppy
SHA-256 is in the [manifest](brickwright-media.json). It is a minimal build
of the released source with a Media Lab startup file. The release and the
resulting floppy carry the [MIT license](LICENSE).
[Microsoft release and source](https://github.com/microsoft/MS-DOS/tree/2d04cacc5322951f187bb17e017c12920ac8ebe2/v4.0)
