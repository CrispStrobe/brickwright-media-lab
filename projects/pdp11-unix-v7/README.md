# UNIX V7 RL02 kit

This is the original [SIMH distribution archive](https://simh.trailing-edge.com/kits/uv7swre.zip), mirrored unchanged for in-app downloads. The archive contains the 10 MiB `unix_v7_rl.dsk`, the publisher's README, and the [Ancient UNIX license](AncientUnix.pdf). Read and accept the license before using the disk.

This product includes software developed or owned by Caldera International, Inc.

Brickwright loads the disk with **Load UNIX V7 disk** on the **PDP-11 UNIX V7** machine. The app verifies the archive and extracted disk individually. Its ACK runner boots a disposable copy for each run.

## Verify or extract the kit

Run the integrity proof from the Media Lab root. It checks the ZIP, the
extracted disk, and the copy of the license PDF against the archive.

```sh
node projects/pdp11-unix-v7/proof.mjs
node projects/pdp11-unix-v7/proof.mjs --extract unix_v7_rl.dsk
```

The optional extraction writes a new disk file. The archive stays intact.
Use that file with **Open local disk** in Brickwright, or set
`BW_PDP11_V7_DISK` to its absolute path for Brickwright's
`test/ack-pdp11.test.mjs` guest tests.

The [Brickwright Code download route](https://github.com/CrispStrobe/brickwright/pull/2085)
fetches this same kit after license acceptance.
