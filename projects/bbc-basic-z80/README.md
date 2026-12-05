# BBC BASIC (Z80) — R.T. Russell, on the BrickWright Z80 machine

R.T. Russell's **BBC BASIC (Z80) v5.00**, the generic **CP/M edition**,
booting as a real interactive interpreter on bw-board's `z80` machine.

- **Upstream:** <https://github.com/rtrussell/BBCZ80> @
  `410e7fb089f9d90f985ec5ed9ec1d40492fbe79f`
- **Artifact:** `bbcbasic.com` — `bin/cpm/BBCBASIC.COM` from that repo,
  **shipped unmodified**, 18,944 B, sha256
  `833839801fe3edbb73b91613eb43ea6052822d2d09dafd08639d120ad3a6e1bd`
- **Licence:** **zlib** (see [`LICENSE`](LICENSE)) — Russell's own terms,
  carried verbatim. BBC BASIC (Z80) is distributed by its author with the
  interpreter prebuilt, so this is the unmodified author's binary, not a
  derivation.

This is the same binary brickwright-lite boots as its built-in BASIC
default (lite's `THIRD-PARTY-NOTICES.md`: *"`static/roms/bbcbasic.com` …
from rtrussell/BBCZ80, shipped unmodified"*), packaged here as a
media-lab project with a reproducibility check and a `runMediaBundle`
boot proof.

## Run with CP/M 2.2 and TMS9918A

In Brickwright, open **Machines → Z80 → BBC BASIC on CP/M 2.2 + TMS9918A**.
Use the Controller screen to enter `DIR`, `BBCBASIC`, then `PRINT 2+2`.
The guest writes the result to the TMS9918A's 40 × 24 text console on a
256 × 192 raster. Try `PRINT 7*6` for a second result.

The [guest proof](proof-vdp.mjs) boots CP/M's CCP and BDOS, lists the disk,
runs the pinned interpreter, and checks both the name table and the actual
rendered digits on a new frame.

```sh
BW_BOARD_DIR=/path/to/bw-board node projects/bbc-basic-z80/proof-vdp.mjs
```

Use [bw-board 0daa6e54](https://github.com/CrispStrobe/bw-board/tree/0daa6e54de3c6007f772acfdabf2e8addbaafcd4)
for the qualified CP/M BIOS and TMS9918A profile.

### Save and reopen a program

In the BBC BASIC prompt, enter these lines one at a time:

```basic
10 FOR I=1 TO 3
20 PRINT "DISK";I
30 NEXT I
20 PRINT "SAVED";I
SAVE "BWPROOF.BAS"
```

The second line 20 replaces the first. The proof exports the resulting
CP/M disk to a new file, opens that file in a second process, boots a fresh
machine, and checks `DIR`, `LOAD`, `LIST`, and `RUN`. The output is
`SAVED1`, `SAVED2`, and `SAVED3`. It also checks that `LOAD` fails
on the original disk.

```sh
export BW_BOARD_DIR=/path/to/bw-board
node projects/bbc-basic-z80/proof-vdp.mjs --export bwproof.cpm
node projects/bbc-basic-z80/proof-vdp.mjs --reopen bwproof.cpm
```

`--export` writes a 256,256-byte CP/M disk image and refuses to overwrite an
existing file. The BBC BASIC program is saved in its tokenized form. The
disk export and reopen procedure uses the CLI proof; a matching Controller
file workflow remains open.

## Run with the BDOS console shim

The standalone `.COM` lesson loads at `0x0100` and uses the Z80
machine's `pcTraps` to service the interpreter's BDOS calls.

Driven through bw-board's canonical `runMediaBundle(...)` (see
[`proof.mjs`](proof.mjs)): the machine is realized, `bbcbasic.com` is loaded
into the `com` slot at `0x0100`, the entry PC is set to `0x0100`, and the
BDOS console shim is installed on `pcTraps`. The **real console transcript**
(verbatim, captured by the proof) is:

```
BBC BASIC (Z80) Version 5.00
(C) Copyright R.T.Russell 2025
>
```

It is a live interpreter. A one-liner:

```
>PRINT 2+2
         4
>
```

…and a stored program:

```
>10 FOR I=1 TO 3
>20 PRINT "Z";I
>30 NEXT I
>RUN
Z1
Z2
Z3
>
```

Every string above is asserted by `proof.mjs` (the boot banner in the
top-level `expect`, the two sessions in `programs[]`). BBC BASIC flushes
type-ahead after each Enter, so `proof.mjs` feeds program lines
prompt-by-prompt (waiting for `>` before the next line). To run it against
your own bw-board checkout:

```
BW_BOARD_DIR=/path/to/bw-board node projects/bbc-basic-z80/proof.mjs
```

## Reproducing the artifact

[`fetch.sh`](fetch.sh) clones `rtrussell/BBCZ80` at the pinned commit and
checks the committed `bbcbasic.com` against upstream's prebuilt
`bin/cpm/BBCBASIC.COM` **byte-for-byte**:

```
$ ./fetch.sh
...
OK — byte-identical to the unmodified upstream BBC BASIC (Z80) CP/M binary.
```

BBC BASIC (Z80) is distributed prebuilt by its author; building it from the
`.Z80` source would need Russell's own CP/M-hosted macro assembler
(`src/*.Z80` + `MAKE.SUB`), which is not what upstream ships. The honest
reproducible check for an unmodified-binary redistribution is byte-identity
to the pinned upstream artifact — the same way lite ships this file.

## Licensing

**zlib** throughout ([`LICENSE`](LICENSE)). No GPL in this project; the
repo-level aggregation terms still apply as described in the top-level
README. The name "BBC BASIC" is used by BBC permission granted to
R.T. Russell, to identify the unmodified upstream interpreter only; this
project does not alter or fork it.
