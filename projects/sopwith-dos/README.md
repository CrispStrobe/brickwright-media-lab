# Sopwith Author’s Edition on the 8086

Open **Machines → 8086 → Sopwith Author’s Edition (DOS)**. Select the
official FreeDOS 1.4 Floppy Edition ZIP or its `120m/x86BOOT.img`, then
select the original `swauth.zip`. Brickwright checks both inputs before
copying the original executable and GPL notice onto a session floppy.

Click the CGA screen in Controller. The floppy starts the novice flight
with keyboard controls. **X** and **Z** change throttle. **Comma** pitches
up and **slash** pitches down. Controller can switch to full screen.

The GPL-2.0-or-later release is David L. Clark’s Author’s Edition from 2003.
The original EXE has a Microsoft runtime copyright notice. The executable
comes from the user's copy of the archive. The pinned source archive
contains the GPL release and its notices.

[Author’s Edition release history](https://fragglet.github.io/sdl-sopwith/history4.html#the-authors-edition) · [Original DOS ZIP](https://raw.githubusercontent.com/fragglet/sdl-sopwith/5f39d553386a1fefa1d5f2fd75c9591826e74fe3/original-files/swauth.zip) · [GPL source ZIP](https://raw.githubusercontent.com/fragglet/sdl-sopwith/5f39d553386a1fefa1d5f2fd75c9591826e74fe3/original-files/gplsrc.zip)

The browser check rejects a changed archive, boots from Machines, and
confirms that the keyboard moves the terrain and lifts the plane. It also
checks that the game archive stays local and that the CGA display returns
from full screen. [Browser check](https://github.com/CrispStrobe/brickwright/blob/8131b745ccc695386b9e3d02a08b8e3d4f7cb578/scripts/verify-sopwith-machine.mjs)
