# MicroWeb offline on the 8086 XT

The lesson opens a two-page site from a local floppy. The original
[INDEX.HTM](INDEX.HTM) links to [MAP.HTM](MAP.HTM) and its
[diagram](MAP.GIF). They are [MIT](LICENSE). Edit the heading or
link in an ASCII text editor and select the edited file as the start
page. Use DOS 8.3 filenames for links to files on the floppy.

## Exact inputs

Open **Machines → 8086 → MicroWeb 2.1 (offline)**. Select the official
[FreeDOS 1.4 Floppy Edition](https://download.freedos.org/1.4/FD14-FloppyEdition.zip)
ZIP or `120m/x86BOOT.img`, and the original
[MicroWeb 2.1 release ZIP](https://github.com/jhhoward/MicroWeb/releases/download/v2.1/MicroWeb.zip).
The startup script uses MicroWeb's 640 × 200 monochrome CGA mode.
The lesson needs the 1.2 MB boot media for the executable and asset pack.

| Item | SHA-256 |
| --- | --- |
| Original release ZIP | `fd0b48540b447e3d1399f9af478c5ee504cb6879f2a7e0449d76ba95d5e51459` |
| `MICROWEB.EXE` | `8f37e6b0cfb2cd4a676f9d26c2781887b15de536e46bd2fb5d1bd71bdc0a0c85` |
| Brickwright `CGA.DAT` | `b12138f7e0e8a6d0665bd6b65c1dee519e7060e85f859f7b5e851b1e147de7c9` |

The [browser source](https://github.com/jhhoward/MicroWeb/tree/da32421274f7ff926871714af76d1a3f660a4f60)
includes GPL-2.0-or-later browser code and
[GPL-3.0-or-later mTCP](https://github.com/jhhoward/MicroWeb/blob/da32421274f7ff926871714af76d1a3f660a4f60/lib/mTCP/TCPLIB/TCP.CPP).
The upstream build uses Open Watcom. The user-supplied ZIP provides the
executable. Brickwright generates its own CGA pack using the
[public-domain FUNSCII bitmap](https://github.com/CrispStrobe/bw-board/blob/59a9bdc6feb0ce5a20ace524b9cfae0e88dd160c/src/funscii-font.js)
and original UI bitmaps. The [CGA pack generator](cga-pack.mjs) retains
[Brickwright’s BSD-3-Clause notice](LICENSE-CGA). The release's data packs are excluded from the
guest floppy.

Click the Controller display. Use Tab and Enter to follow each local link.
Esc exits to DOS. The guest runs offline.

The Chromium check matched both headings and the diagram against the
Controller framebuffer. It followed both links in full screen,
exited to DOS, and booted an imported replacement start page.

## Headless FreeDOS check

From the Media Lab root, use Node.js and unzip with the Board checkout used
by Media Lab CI.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --fetch --project microweb-offline
```

The check fetches the pinned publisher ZIP and regenerates Brickwright's CGA
pack. It checks the page headings, local link targets and decoded GIF in the
guest's framebuffer. Both the original and edited start pages complete the
round trip through the map and return to DOS.
