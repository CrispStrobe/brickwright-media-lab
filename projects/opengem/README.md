# OpenGEM 7 RC3 on FreeDOS

Open **Machines → 80386 → OpenGEM 7 RC3** in Brickwright. Select the
[official FreeDOS 1.4 Floppy Edition ZIP](https://download.freedos.org/1.4/FD14-FloppyEdition.zip)
or its `120m/x86BOOT.img`, then choose **Run**. Brickwright builds a
session floppy, starts the 640 × 480 VGA desktop in Controller, and routes
pointer movement through the PC’s PS/2 mouse. Move the pointer toward the
menu bar to open a guest menu. Use **Save image** in Controller to keep
the session floppy.

The launcher fetches the checksum-pinned release from upstream. Its floppy
uses the desktop and its resources, `GEMVDI.EXE`, `GEM.EXE`, `GEM.RSC`,
`GEM.CFG`, `GEMSET.RSC`, `SDPSC9.VGA`, and `CTMOUSE.EXE`. It mounts
`DESKTOP.APP`, `DESKTOP.RSC`, `DESKTOP.INF`, `DESKTOP.DFN`,
`DESKTOP.FMT`, `DESKHI.ICN`, and `DESKLO.ICN` alongside them and
points the initial desktop window at drive A.

The release carries the OpenGEM GPL-2.0-or-later notice. The bundled
CuteMouse binary matches the official 2.1 beta 4 archive by SHA-256. That
archive includes the driver source and GPL v2 text. Brickwright keeps the
OpenGEM notice files on the guest floppy. [OpenGEM 7 RC3 SDK](https://github.com/shanecoughlan/OpenGEM/tree/ac06b1a3fec3f3e8defcaaf7ea0338c38c3cef46/source/OpenGEM-7-RC3-SDK) · [CuteMouse source and licence](https://cutemouse.sourceforge.net/)

Run `./fetch.sh` to download and verify the release archive and notice.
Use `./fetch.sh --extract` to also unpack the release.

## Headless desktop check

The CLI check boots the pinned FreeDOS floppy on the 386 AT profile,
launches OpenGEM, and verifies the 640 × 480 desktop and drive A window.
It sends PS/2 pointer input and checks that a guest menu opens. It also
checks that the session floppy retains the drive A configuration and
the original licence notice.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --fetch --project opengem
```
