# Read and rebuild a manual in AMB Reader

This lesson pairs the DOS AMB Reader with an original, three-page Brickwright
manual under [MIT](LICENSE). The starter book uses plain ASCII AMA articles
plus a title. The DOS reader and host packer are separate upstream tools.

| Input | SHA-256 |
| --- | --- |
| [AMB Reader 20250827 DOS ZIP](https://mateusz.fr/amb/archiwum/amb-20250827-dos.zip) | `b8b8b4e51d19ab4204f4ab419bd2673fc535b9c9bf11ff36895adb519fb220fa` |
| [AMB Reader 20250827 source](https://mateusz.fr/amb/archiwum/amb-20250827.tar.xz) | `a4dcf22849579b7ff9fea3c4b6e4e1e5d58aa793616f935678b239dd1a6e2a30` |
| [AMBPACK 20250826 source](https://mateusz.fr/amb/archiwum/ambpack-20250826.tar.xz) | `a82acf1b1f130e1777a530b898e381cf5ed900e978be523935efb6192a54dc24` |
| Starter `manual.amb` | `ef26cb0d601ff390958f7496a4ff23d80e83b47cc97ed13c3a1c9eb92957109e` |

Mateusz Viste licenses both tools under MIT. The selected DOS COM identifies
the Open Watcom C/C++16 runtime and an UPX signature. Exact linked-component
review remains open. Supply the original reader ZIP when launching. The guest
receives its COM and accompanying notice, along with the selected book. [Upstream tools and format](https://mateusz.fr/amb/)

## Read the supplied book

1. Open **Machines → 8086 → AMB Reader (DOS)** in Brickwright.
2. Supply the FreeDOS 1.4 Floppy Edition ZIP or its `720k/x86BOOT.img` and the
   original AMB Reader ZIP. Run the guest.
3. Focus the Controller screen. Use Tab to select **Disks and saved work**,
   Enter to follow it, and Esc to return to the index.

## Build and read an edited book

Download the pinned AMBPACK source and verify its SHA-256 above. Extract it and
run `make` in its directory. From this project, copy `book/` and edit the copy's
`disks.ama` heading. Then pack the edited directory into a new file.

```sh
/path/to/ambpack c edited-book edited.amb
/path/to/ambpack t edited.amb
```

Open **AMB Reader (DOS)** again and select `edited.amb` in the optional book
field. Follow the same link to see the new heading. The local book limit is 64
KiB. AMBPACK can order directory entries differently on different filesystems.
Compare the unpacked articles or use `ambpack t` to check archive contents.

Chromium verified the index, link navigation, full screen, and the revised
heading after importing a book rebuilt by the pinned AMBPACK.

## Headless FreeDOS check

With a Board checkout and Node.js, a C compiler, make, tar with xz support,
and unzip available, run this from the Media Lab repository root.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --project amb-reader --fetch
```

The check boots the pinned FreeDOS XT floppy, opens the starter book, and
uses Tab, Enter, and Esc to follow a link, return to the index, and exit to
DOS. Then it builds the pinned AMBPACK source, edits a copy of the article,
and verifies the revised heading from a fresh boot. The two publisher
downloads stay local. The build directory is removed after packing.
