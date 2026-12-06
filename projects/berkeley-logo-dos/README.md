# Berkeley Logo 3.6 on the 8086

Open **Machines → 8086 → Berkeley Logo 3.6 (DOS)**. Select the official FreeDOS 1.4 Floppy Edition ZIP or `120m/x86BOOT.img`, then click **Run**. Brickwright verifies Brian Harvey's publisher archive and opens an editable Logo program in Code. The original DOS interpreter runs it in Controller on a 640 × 200 CGA display.

Change `cs square 60 ht` to `cs square 80 ht` and press **Run Logo** or the green flag. Each run starts a fresh copy of the floppy with your current source in `SQUARE.LGO`. Controller can download that file directly or save the whole floppy. Use Code's **Open** and **Save** for standalone Logo files. The editor accepts `.lgo` and `.lg`.

Click the Controller screen to interact with Logo. Enter `TEXTSCREEN` to see the prompt, then `PRINT SUM 40 2` to check it. The full-screen control keeps the turtle drawing visible.

The archived DOS distribution is labeled 5.3 and contains two executables. Its XT-compatible `BL.EXE` reports version 3.6. The archive contains GPL-2.0-or-later source and notices for the separately licensed Zortech/Symantec runtime. The extended-memory executable, Jove editor, and full upstream procedure/help library remain separate.

[Berkeley Logo download page](https://people.eecs.berkeley.edu/~bh/logo.html) · [FreeDOS 1.4](https://download.freedos.org/1.4/)

## Reproduce the Controller check

```sh
node scripts/verify-berkeley-logo-machine.mjs http://127.0.0.1:8765/ x86BOOT.img
```

The browser probe checks the publisher download and rejects a modified boot image. It checks all four edges of the starter drawing and two edited squares, compares the downloaded source with the floppy, and sends a command to the Logo prompt in Controller.

## Headless FreeDOS check

From the Media Lab root, use Node.js and an Info-ZIP `unzip` that supports
Implode compression, with the Board checkout used by Media Lab CI.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --fetch --project berkeley-logo-dos
```

The check downloads the pinned publisher archive, runs the starter on an
8086 XT, and verifies the 60-unit and 80-unit squares in the 640 × 200 CGA
framebuffer. Logo evaluates a command and saves the procedure to the
floppy. A fresh FreeDOS boot loads that procedure and draws a 40-unit square
from it.
