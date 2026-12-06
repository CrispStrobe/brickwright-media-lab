# Relay Room for the Z-machine

The original [Inform source](relay-room.inf) describes two rooms, a jumper
and a relay. Download the [Z-machine v5 story](relay-room.z5) with GitHub’s
**Download raw file** button and open it in a Z-machine interpreter.
The [lesson ZIP](relay-room.zip) contains the story, editable source, and
both MIT notices. The [manifest](brickwright-media.json) records their sizes
and SHA-256 checksums.

Play with `take jumper`, `north`, and `examine relay`. At the relay, use
`save` and name the file `open.qzl`. Type `put jumper in relay`,
`examine relay`, then `save` again as `closed.qzl`. Reload either save and
compare the lamp and `inventory`.

## Rebuild and verify

Run from the Media Lab repository root with Node 22, a host C compiler,
Make, and tar. The archives are checked before the compilers are built.

```sh
projects/punyinform-zmachine/fetch.sh
node projects/punyinform-zmachine/proof.mjs
python3 projects/punyinform-zmachine/package.py --check
```

The test builds Inform 6 and terminal Frotz from source. It reproduces
the 37,376-byte story, checks each Quetzal file, and starts a fresh Frotz
process for each restore. The open save keeps the jumper in inventory.
The closed save keeps the lamp green and the jumper in the relay. The
test also changes green to amber, rebuilds the edited source, and plays
through the edited puzzle.

The story and its scripts are [MIT](LICENSE). The story file also includes
the MIT PunyInform library, whose [original notice](LICENSE.punyinform)
ships alongside it. The exact build inputs are PunyInform 6.8 and Inform
6.44, using Inform’s Artistic-2.0 option. The terminal proof uses Frotz
2.55 under GPL-2.0-or-later. The compiler and interpreter are built locally
from pinned sources. The Frotz input is Debian’s source repack of upstream
commit `acf205585a9472d27c07c0fe62da4b8bc89d1ec7`. Its interpreter source files
match the upstream release. The [Brickwright Machines entry][app]
uses the same story and accepts the publisher's DOS archive.

- [PunyInform 6.8 source](https://github.com/johanberntsson/PunyInform/tree/936bd12b3583ddd6e80fb45100d1d00a60cf211d)
- [Inform 6.44 licence choices](https://github.com/DavidKinder/Inform6/blob/973a81bebcbd613578b1cc6a1b23a009fe06abd8/licence.txt)
- [Frotz 2.55 release](https://gitlab.com/DavidGriffith/frotz/-/tags/2.55)
- [Debian Frotz 2.55 source archive](https://deb.debian.org/debian/pool/main/f/frotz/frotz_2.55+dfsg.orig.tar.xz)


## FreeDOS PC/XT qualification

A headless Brickwright session used the [original Frotz 2.55 DOS ZIP][dos]
with SHA-256 `08f4102752f3e0db26d0b61fc8ff62e18a00f6d37eba46f5bd02bf676165f153`
and a copy of the [Media Lab FreeDOS XT floppy](../dos-guest-media/README.md).
The session copied `FROTZ.EXE`, its `COPYING.TXT`, and the verified story
as `RELAY.Z5` onto the floppy, then started `FROTZ RELAY.Z5` with CGA text.
It ran on bw-board `17e4db8b3bfe3171a1571e184f84c8033642ce71`.

The CLI proof exercises the same puzzle in a fresh PC/XT without loading
Brickwright's UI. Set `BW_BOARD_DIR` to an installed bw-board checkout.
The proof was run on `7ae919fdd9c88901617d0379bb537152154868de`. Pass
the original Frotz ZIP from the link above and optionally give a new
output path to keep the prepared boot floppy.

```sh
BW_BOARD_DIR=/path/to/bw-board node projects/punyinform-zmachine/proof-dos.mjs \
  /path/to/frotz255.zip --image /tmp/relay-room.img
```

The optional file contains the starting game. Open it with **Machines →
8086 → Boot a local 8086 floppy** and type `PLAY`. The output is separate
from the save produced and restored during verification.

The XT keyboard solved the puzzle and wrote `RELAY.QZL`. The app exported
the floppy after Frotz exited. The proof checked the save file’s Quetzal
header, booted a fresh XT from the exported floppy, and used `restore`,
`examine relay`, and `inventory` to confirm the lamp and jumper state.

### DOS executable provenance

The [release record](frotz-dos-release.json) pins the ZIP, the MZ
executable, and its accompanying licence notice. The proof checks all three
before preparing the boot floppy. The executable contains a Borland C++
1991 runtime marker. The Frotz source grant covers Frotz. A redistribution
decision for this binary also needs evidence for the runtime linked into
the executable. Supply the original DOS ZIP locally.

The [Frotz 2.55 build instructions][source] describe both Borland and Open
Watcom 16-bit builds. Before hosting a replacement build, identify the
exact linked runtime and the embedded DOS fonts. Then rerun the XT story
and Quetzal save/reopen proof against the replacement bytes.

[dos]: https://www.ifarchive.org/if-archive/infocom/interpreters/frotz/frotz255.zip
[app]: https://github.com/CrispStrobe/brickwright/pull/2041
[source]: https://gitlab.com/DavidGriffith/frotz/-/blob/2.55/INSTALL_DOS
