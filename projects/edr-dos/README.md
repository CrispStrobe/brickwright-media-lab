# EDR-DOS on PC/XT and 386 AT

This proof boots the publisher's single-kernel EDR-DOS 20260309 floppy.
It runs `VER` and `DIR`, writes a guest file, checks its exact FAT12 bytes,
then boots a fresh machine with the written disk and reads the file with
`TYPE`. The PC/XT uses the bw-board BIOS. The 386 AT uses the pinned LGPL
Bochs BIOS and VGABios.

```sh
projects/edr-dos/fetch.sh
BW_BOARD_DIR=/path/to/bw-board node projects/edr-dos/proof.mjs
```

The [publisher release](https://github.com/SvarDOS/edrdos/releases/tag/v20260309)
is tagged at
[`579ab14`](https://github.com/SvarDOS/edrdos/tree/579ab148df4d6af82752155137e0cad6a31b1a34).
## Prepare and boot in Brickwright

```sh
projects/edr-dos/fetch.sh
node projects/edr-dos/prepare.mjs edrdos.img
```

The recipe verifies the release ZIP and the exact 1.44 MB floppy against the
[manifest](brickwright-media.json). It preserves any existing output file.
Pass an already downloaded publisher ZIP as a second argument to reuse it.

- **Machines → 8086 → Boot a local 8086 floppy**. Select `edrdos.img` and boot.
- **Machines → 80386 → FreeDOS VGA (named 386 profile)**. Select the same file
  under **Floppy** and choose **Boot FreeDOS VGA**.

Use the Controller screen for keyboard input. At the `A:\>` prompt, try
`VER` or `DIR`. The guest writes to a session copy of the image. To reproduce
the boot, console input and saved-floppy check on the named AT profile, run:

```sh
BW_BOARD_DIR=/path/to/bw-board node projects/edr-dos/proof.mjs --named-at
```

EDR-DOS cites the [2022 DRDOS, Inc. grant for CP/M and its derivatives](https://github.com/SvarDOS/edrdos/blob/579ab148df4d6af82752155137e0cad6a31b1a34/license.htm).
The image retains licensing notices and includes FreeDOS SYS under
[GPL-2.0-or-later](https://github.com/FDOS/kernel/blob/c0127001908405d30d90f1755ad10c1b59ea8c90/sys/sys.c#L14).
Media Lab fetches the original image from the publisher. The full SvarDOS
distribution and application and DPMI compatibility remain separate qualification work.
