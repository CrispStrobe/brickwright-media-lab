# Berkeley Logo 3.6 on the 8086

Open **Machines → 8086 → Berkeley Logo 3.6 (DOS)**. Select the official
FreeDOS 1.4 Floppy Edition ZIP or `120m/x86BOOT.img`. The 1.2 MB floppy
has room for the interpreter. Brickwright downloads Brian Harvey's DOS
package directly from UC Berkeley, checks the archive and extracted
members, and starts the interpreter in Controller.

Click the Controller screen and enter these lines.

```logo
print sum 40 2
load "square.lgo
cs square 60 ht
```

The first line prints 42. The other lines load the supplied Brickwright
sample and draw a square in CGA. `TEXTSCREEN` returns to the text display.
The Controller full-screen control keeps the drawing visible.

The archived DOS distribution is labeled 5.3 and contains two
executables. Its XT-compatible `BL.EXE` reports version 3.6. The archive
contains GPL-2.0-or-later source and notices covering the separately
licensed Zortech/Symantec runtime. The extended-memory executable, Jove
editor, and full upstream procedure/help library are separate from this
lesson.

[Berkeley Logo download page](https://people.eecs.berkeley.edu/~bh/logo.html) · [FreeDOS 1.4](https://download.freedos.org/1.4/)

The browser check uses the original download, rejects a changed boot
image, runs the commands through the real Controller keyboard, checks
all four CGA edges, and returns to the Logo prompt. [Browser check](https://github.com/CrispStrobe/brickwright/blob/e3403fde040f593101683c81915bcf7457af0f8e/scripts/verify-berkeley-logo-machine.mjs)
