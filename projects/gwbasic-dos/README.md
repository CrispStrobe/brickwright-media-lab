# GW-BASIC on FreeDOS and the PC/XT

This lesson boots FreeDOS, runs a numbered program in the 2026 rebuild of
GW-BASIC and leaves the interpreter at `Ok`. Open
[`brickwright-media.json`](brickwright-media.json) in Brickwright Machines
using its raw GitHub URL. The manifest pins the
[720 KiB boot floppy](gwbasic-720.img) and its PC/XT geometry. You can also load
the floppy directly using **Machines → 8086 → Boot a local 8086 floppy**.

The original sample sums the squares from 1 through 6, prints 91, and writes
`RESULT.TXT`. In Controller, type `20 FOR I=1 TO 7`, press Enter, then type
`RUN` and press Enter. The new result is 140. To keep the program on the floppy,
enter `SAVE "PROG.BAS",A`. Enter `SYSTEM` to return to FreeDOS. The
[original lesson source](PROG.BAS) is MIT-licensed. The
[standalone DOS ZIP](gwbasic-dos.zip) holds just the interpreter and notices.

## Provenance and rebuild

- [TK Chia's 20261005 release](https://codeberg.org/tkchia/GW-BASIC/releases/tag/20261005)
  provides `GWB26A05.ZIP`. The package uses the unchanged 51,296-byte
  `DEVEL/GWBASIC/GWBASIC.EXE`, SHA-256
  `ceb0c57c1c31981844a2e41b375cd14f77630e3e200419fe746b501d21dcf333`.
- [Exact assembly source](https://codeberg.org/tkchia/GW-BASIC/src/commit/1432e385776554e43784b411eda7b8b2a9709e73)
  and [upstream MIT notice](LICENSE-GWBASIC). The port identifies some OEM
  routines derived from the [MIT-released MS-DOS 1.25 BASICA.COM](https://github.com/microsoft/MS-DOS/tree/2d04cacc5322951f187bb17e017c12920ac8ebe2/v1.25/bin).
  Its [Microsoft notice](LICENSE-MSDOS) is included. The build links assembly
  modules directly into the DOS EXE. JWasm and JWlink run on the build host.
- The image uses the same FreeDOS kernel and FreeCOM bytes as the
  [reviewed minimal floppy](../dos-guest-media/README.md). Their corresponding
  source and notices are in [kernel-source.zip](../dos-guest-media/kernel-source.zip)
  and [freecom-source.zip](../dos-guest-media/freecom-source.zip).
- To recreate the floppy and standalone archive, put `GWB26A05.ZIP`,
  `freedos14.zip`, `kernel.zip` and `freecom.zip` in one directory and run
  `python3 prepare.py INPUT_DIRECTORY OUTPUT_DIRECTORY`. The FreeDOS download
  paths are in the shared boot media README. The recipe verifies all four inputs.

The pinned source rebuilt byte-for-byte to the release executable. On macOS
the host tools required a malloc header shim and its GNU linker map flag
for JWasm was omitted. The preprocessing timestamp is a comment. The build
set `OEMVER=2026-10-05` explicitly.

Run `BW_BOARD_DIR=/path/to/bw-board node proof.mjs` to verify the image
digest, boot it on the clean-room XT BIOS, and save the keyboard edit as
ASCII BASIC. The check returns to FreeDOS, deletes the old result, then
cold boots the saved floppy and verifies that the edited program
recreates `RESULT.TXT` with `140`. An independent QEMU control
also ran the released EXE and obtained 91 from the original program.

Serial I/O in this rebuild is stubbed. Joystick, light pen and printing
remain outside this lesson's verification.
