# Relay Room for the Z-machine

The original [Inform source](relay-room.inf) describes two rooms, a jumper
and a relay. Download the [Z-machine v5 story](relay-room.z5) with GitHub’s
**Download raw file** button and open it in a Z-machine interpreter.
The [manifest](brickwright-media.json) records the exact size and SHA-256.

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
from the pinned upstream archives. Brickwright Machines and DOS guest
interpreter qualification remain open.

- [PunyInform 6.8 source](https://github.com/johanberntsson/PunyInform/tree/936bd12b3583ddd6e80fb45100d1d00a60cf211d)
- [Inform 6.44 licence choices](https://github.com/DavidKinder/Inform6/blob/973a81bebcbd613578b1cc6a1b23a009fe06abd8/licence.txt)
- [Frotz 2.55 release](https://gitlab.com/DavidGriffith/frotz/-/tags/2.55)
