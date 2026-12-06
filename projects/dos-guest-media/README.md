# DOS guest downloads

These files are independent guest media fetched by Brickwright when a learner
chooses Run. The app distribution does not contain them. [Artifact sizes and SHA-256](artifacts.json)

## Boot media and source

[freedos-720.img](freedos-720.img) is the minimal 720 KiB FreeDOS FAT12
floppy for the PC/XT. [freedos-1200.img](freedos-1200.img) is the 1,200 KiB
floppy for the 386 AT. Each contains its original FreeDOS boot sector, the
8086 kernel 2043 and the English FreeCOM shell. [prepare.py](prepare.py)
preserves the geometry from the official `720k/x86BOOT.img` or
`120m/x86BOOT.img` and verifies the exact kernel and shell bytes against
that release before generating the filesystem. A minimal startup batch
opens the DOS prompt directly.

- [FreeDOS Kernel source with boot code, build scripts and notices](kernel-source.zip)
- [FreeCOM source with build scripts and notices](freecom-source.zip)
- [FreeDOS 1.4 archive](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/distributions/1.4/FD14-FloppyEdition.zip)
- [Kernel 2043 package](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/base/kernel.zip)
- [FreeCOM 0.86 package](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/base/freecom.zip)

## Start a FreeDOS machine

Paste the raw URL of either machine manifest into **Machines → Import**,
then choose **Run**. Brickwright downloads the matching floppy and checks
its SHA-256. Select the Controller screen to enter `VER` or `DIR` at the
`A:\>` prompt.

| Machine | Import manifest | Floppy |
| --- | --- | --- |
| 8086 PC/XT with CGA | [PC/XT manifest](brickwright-media.json) | 720 KiB |
| 386 AT with VGA | [AT manifest](brickwright-at.json) | 1,200 KiB |

To verify the published floppies on a bw-board checkout, run:

```sh
BW_BOARD_DIR=/path/to/bw-board node projects/dos-guest-media/proof.mjs
```

The check boots both manifests, runs DOS commands, writes a file, and reads
the file after a fresh boot of the captured floppy.

## Runtime and application media

| Download | Contents and redistribution |
| --- | --- |
| [CWSDPMI 7a](cwsdpmi.zip) | Unmodified FreeDOS archive. The original package includes the extender's notice, GPL text and buildable source in `SOURCE/CWSDPMI/SOURCES.ZIP`. [Publisher package](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/tools/cwsdpmi.zip) |
| [DJGPP EMU387](emu387.zip) | The unmodified `bin/emu387.dxe` and its three COPYING files from DJGPP 2.05. The `copying.dj` runtime exception explicitly identifies this file, with instructions for obtaining DJGPP. [Original DJGPP 2.05 archive](https://www.delorie.com/pub/djgpp/current/v2/djdev205.zip) · [Redistribution guide](https://www.delorie.com/djgpp/doc/ug/basics/copy-redist.html) |
| [CuteMouse 2.1 beta 4](cutemouse.zip) | Unmodified GPL release with the driver, COPYING and build files under `source/ctmouse`. [Upstream project and archive](https://cutemouse.sourceforge.net/) |
| [SQLite 3.46.1r1 DOS](sqlite-dos.zip) | Original FreeDOS package's unmodified executable and its notices. The public-domain SQLite port is accompanied by the original [corresponding source archive, DOS patch and build rules](sqlite-source.zip). [FreeDOS package record](https://fd.lod.bz/repos/latest/html/en/devel/sqlite/20250410.0/index.html) |
| [TPASM 1.12 DOS](tpasm-dos.zip) | The original assembler, license, manual and extender from the [V1.12 release](https://github.com/SuperIlu/TPASM/releases/tag/V1.12). [Corresponding GPLv2 source and DOS makefile](tpasm-source.zip). The bundled extender matches the FreeDOS CWSDPMI package above byte for byte. |
| [GrafX2 2.2 DOS](grafx2.zip) | Exact upstream DOS package. Includes the GPLv2 editor, graphics assets, dependency sources and build script under `source/grafx2/`. [DOS port source and packaging](https://github.com/deverac/grafx2-dos/tree/4258bdd7dd527b33cb0f4a7486642587af122d59) |

The [DOS tools collection](tools/README.md) adds WDe, lDebug and gifsicle. It includes their runtime archives, notices and source information.

To reproduce the files, save the upstream archives using the names in
`INPUTS` in `prepare.py`, then run
`python3 projects/dos-guest-media/prepare.py INPUT_DIRECTORY OUTPUT_DIRECTORY`.
The generator rejects differing publisher bytes before processing them.

## DOS language worksheets

The guest checks boot the pinned 720 KiB FreeDOS floppy on the PC/XT
configuration with the 80186 instruction set required by the supplied
executables. They drive FreeCOM through the XT keyboard, check the missing
worksheet diagnostic, copy each sample to the interpreter's expected filename
inside DOS, and compare the CGA text output. The zForth GPIO worksheet also
checks the four writes to the emulated I/O ports.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs \
  --project ubasic-dos --project forth-dos --project tcl-dos --project fe-dos
```
