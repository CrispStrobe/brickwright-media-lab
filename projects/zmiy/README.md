# Zmiy 0.85.2 on an 8086

Open **Machines → 8086 → Zmiy 0.85.2**. Select the official FreeDOS 1.4
Floppy Edition ZIP or its `720k/x86BOOT.img`. Also select the original
Zmiy 0.85.2 ZIP. Brickwright checks both inputs against their SHA-256
hashes and boots a session floppy with the game and its notices.

Click the Controller screen to focus the XT keyboard. Use the arrow keys
to steer, **P** to pause, **Enter** to resume and **Esc** to exit to FreeDOS.
Use the Controller header to switch to full screen.

The floppy starts `ZMIY /cga /timer=loop` using the PC/XT display and timer.
The game's source and notice identify Mateusz Viste’s release as
BSD-2-Clause. The release Makefile identifies Open Watcom 1.9 and UPX as
inputs to the executable. Import the original archive from its publisher.

[Zmiy release archive](https://sourceforge.net/projects/zmiy/files/v0.85.2/zmiy.zip/download) · [FreeDOS 1.4 Floppy Edition](https://download.freedos.org/1.4/)

## Headless controls check

The CLI check boots the pinned 720 KiB FreeDOS floppy on the PC/XT,
launches the CGA game from FreeCOM, and reads the rendered screen.
It verifies the Down turn, a stationary snake while paused, resumed
motion after Enter, and a working DOS prompt after Escape.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --fetch --project zmiy
```

The check uses the publisher ZIP. The download stays local to the checkout.
