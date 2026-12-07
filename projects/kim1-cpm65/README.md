# CP/M-65 on KIM-1

## Minimal downloads

The minimal archives are compact boot fixtures for all three KIM-1 drive
interfaces. In Brickwright Machines, open KIM-1 → CP/M-65, select the drive
and press Run to download the matching development archive.

| Drive | Package | Disk geometry |
| --- | --- | --- |
| Direct SPI SD | [SPI archive](spi-minimal.zip) and [manifest](spi-minimal.json) | 32 MiB, 512-byte sectors |
| Corsham parallel disk | [Corsham archive](corsham-minimal.zip) and [manifest](corsham-minimal.json) | 77 tracks, 26 × 256-byte sectors |
| K-1013 | [K-1013 archive](k1013-minimal.zip) and [manifest](k1013-minimal.json) | Same geometry in single-sided IMD format |

Each archive uses its own loader and boot track, with CCP.SYS, BDOS.SYS and
HELLO.ASM. The Corsham and K-1013 archives include the CP/M-65 BSD-2-Clause
notice and credit Eduardo Casino's KIM-1 port. The K-1013 recipe preserves the
upstream track order, sector identifiers and interleave. The remaining blocks
are clear for your files.

To regenerate the Corsham and K-1013 archives, use the pinned original
ZIPs and the pinned source revision's LICENSE:

```sh
python3 prepare-floppy.py corsham kim-1-sdshield.zip LICENSE corsham-minimal.zip
python3 prepare-floppy.py k1013 kim-1-k1013.zip LICENSE k1013-minimal.zip
```

Run `BW_BOARD_DIR=/path/to/bw-board node proof.mjs --minimal` to check all
three package hashes and boot each drive through the KIM-1 TTY. The check
reads the bundled file, renames it, captures the raw image, and boots
a fresh KIM-1 with that image. It checks the new name and the original
contents with `DIR` and `TYPE`.

From the repository root, run the same check in the Media Lab CLI's
capability report. It uses only the checked-in bundles and the supplied
emulator checkout.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --project kim1-cpm65/minimal --json
```

The `kim1-cpm65` report entry still covers the publisher archives with
`--fetch`. The two entries report their evidence independently.

### Keep a disk across Brickwright sessions

1. In Controller, wait for the `A>` prompt. Enter `REN NOTES.ASM=HELLO.ASM`
   and wait for the prompt to return.
2. Click **Save image**. The exported `.img` is a raw disk copy. The SPI
   image is 32 MiB. Corsham and K-1013 each use a 512,512-byte raw image.
3. Open **Machines → KIM-1 → CP/M-65**, select the same drive and open its
   info button. Choose the file under **Saved CP/M-65 disk (.img)** and
   click **Run**. Brickwright checks the boot track to distinguish the two
   same-size disk formats and obtains the loader from the pinned archive.
   Where downloads are disabled, select the original upstream ZIP too.
4. Enter `DIR` and `TYPE NOTES.ASM` to check the renamed file and its contents.

### SPI disk provenance

The [40 KiB SPI archive](spi-minimal.zip) contains the paper-tape loader and a
32 MiB SD disk with the CP/M-65 boot track, CCP.SYS, BDOS.SYS and HELLO.ASM.
The archive includes the BSD-2-Clause notice from the
[pinned CP/M-65 source](https://github.com/davidgiven/cpm65/tree/ff7f5f938607195c562e53f0a4558086aab4663a).
The SPI driver credits Eduardo Casino, Ryan Roth and George Foot. The remaining
disk space is clear for your own files.

To rebuild, use the pinned upstream `kim-1-sdcard.zip` and the `LICENSE` file
from that source revision, then run
`python3 prepare-spi.py kim-1-sdcard.zip LICENSE spi-minimal.zip`.
The recipe verifies both inputs and copies only the boot track and the allocated
blocks and directory entries for the three named files. The [manifest](spi-minimal.json)
records the archive size and SHA-256.

Run `BW_BOARD_DIR=/path/to/bw-board node proof.mjs --spi-minimal` to boot the
archive on the KIM-1 emulator and check `DIR` and `TYPE HELLO.ASM` through TTY.

## Original archives

Run `./fetch.sh` to fetch and verify the three pinned archives from the
[CP/M-65 upstream dev release](https://github.com/davidgiven/cpm65/releases/tag/dev).
The project uses BSD-2-Clause for CP/M-65 itself. The release builds also collect
third-party guest utilities, each with its own terms. The script fetches from
upstream so Media Lab does not redistribute that collection. SHA-256 pins guard
against a moving development release.

In Machines, under KIM-1, choose CP/M-65 and the drive matching the
original upstream ZIP. Choose that ZIP in the local file picker to boot it
with the bundled Brickwright ROM, then use `DIR` in Controller. The ZIP stays
in the current session.

For manual setup in the Circuits KIM-1 panel, select the Brickwright ROM and TTY. Use a
programmable memory map with RAM in $0400–$16FF and $2000–$FFF9, or use the
expanded-RAM option. Mount `spi.raw` with SD (SPI), or `corsham.dsk` with Corsham
(DSK), or `k1013.imd` in K-1013 drive A. Import the matching paper tape and send `0200 G` through the terminal.

`BW_BOARD_DIR=/path/to/bw-board node proof.mjs` boots all three discs and verifies the
CP/M banner, the guest directory listing from `DIR`, and return to the prompt.
Use a Brickwright ROM with the fixed serial-delay entries at $1ED4 and $1EEB.

## Assemble and run editable 6502 source

The development disks include CP/M-65, HELLO.ASM, BEDIT.COM and ASM.COM.
Use the archive for your drive with Node.js 22, `unzip` and a bw-board checkout.

| Drive | Development package | Manifest |
| --- | --- | --- |
| Direct SPI SD | [spi-development.zip](spi-development.zip) | [SHA-256 and provenance](spi-development.json) |
| Corsham parallel disk | [corsham-development.zip](corsham-development.zip) | [SHA-256 and provenance](corsham-development.json) |
| K-1013 ImageDisk | [k1013-development.zip](k1013-development.zip) | [SHA-256 and provenance](k1013-development.json) |

```sh
BW_BOARD_DIR=/path/to/bw-board node run-native-asm.mjs spi-development.zip
```

The example prints `X`. Copy [native-demo.asm](native-demo.asm), change
`lda #88` to `lda #89`, and pass the new source file after the archive to
print `Y`. BEDIT saves the typed source as `BWDEMO.ASM`,
`ASM BWDEMO.ASM BWDEMO.COM` builds it inside CP/M-65, and the runner checks
the directory before executing it. Each run uses a fresh in-memory copy of
the disk. Source needs to fit BEDIT’s ASCII line input, and the guest program
must return to the CP/M prompt without interactive input. The CLI defaults to
the Corsham development disk and also accepts all three pinned upstream ZIPs.

Pass `--stage-source` to place the editor text directly on a fresh copy of the
disk before boot. This supports ASCII source up to one 16 KiB extent and
keeps long source lines intact. CP/M-65 still assembles and runs the program
inside the guest. The standard command uses BEDIT so it also exercises the
original editor and its line input limit.

```sh
BW_BOARD_DIR=/path/to/bw-board node run-native-asm.mjs --stage-source spi-development.zip edited.asm
```

To keep the compiled program, save the resulting raw disk and reopen it in a
fresh KIM-1 session with the same drive ZIP.

```sh
BW_BOARD_DIR=/path/to/bw-board node run-native-asm.mjs --save-image my-program.img k1013-development.zip edited.asm
BW_BOARD_DIR=/path/to/bw-board node run-native-asm.mjs --reopen-image my-program.img k1013-development.zip
```

The save includes `BWDEMO.ASM`, `BWDEMO.COM` and the assembler's symbol file.
The reopen command boots from the saved disk and runs the existing
`BWDEMO.COM`. To load the same disk in Brickwright, select its drive and
choose the file under **Saved CP/M-65 disk (.img)** in Machines.

To reproduce the archives, use `./fetch.sh /path/to/archives` to retain the
verified upstream ZIPs. The builds preserve the boot track and the five selected
files and include the [CP/M-65 notice](https://github.com/davidgiven/cpm65/blob/ff7f5f938607195c562e53f0a4558086aab4663a/LICENSE)
and the [LLVM-MOS SDK notice](https://github.com/llvm-mos/llvm-mos-sdk/blob/v23.0.0/LICENSE).

```sh
python3 prepare-spi.py kim-1-sdcard.zip CPM65-LICENSE spi-development.zip --development LLVM-MOS-LICENSE
python3 prepare-floppy.py corsham kim-1-sdshield.zip CPM65-LICENSE corsham-development.zip --development LLVM-MOS-LICENSE
python3 prepare-floppy.py k1013 kim-1-k1013.zip CPM65-LICENSE k1013-development.zip --development LLVM-MOS-LICENSE
```

## Pascal-M on the direct SPI guest

[Download the Pascal-M SPI ZIP](spi-pascal.zip) and check it against
[the bundle manifest](spi-pascal.json). The archive includes the boot tape,
the 32 MiB raw SPI disk, source provenance and the CP/M-65, Pascal-M and
LLVM-MOS runtime notices. It is also compatible with Brickwright's local
Pascal-M import when that Machines route is installed. It keeps the same
disk and tape bytes as the compact local recipe.

The pinned original SPI release also contains Pascal-M. The regular
development ZIPs continue to carry their assembler payloads.

```sh
./fetch.sh /path/to/archives
export BW_BOARD_DIR=/path/to/bw-board
node run-native-asm.mjs --stage-source spi-development.zip tpa-probe.asm
node run-native-pascal.mjs spi-pascal.zip
node run-native-pascal.mjs --save-image saved-pascal.img spi-pascal.zip edited.pas
node run-native-pascal.mjs --reopen-image saved-pascal.img spi-pascal.zip
```

The memory probe prints `30-FF`. BDOS function 42 returns a transient area
from `$3000` up to `$FF00` exclusive, or 52,992 bytes. PINT reports
`BD6F` hexadecimal bytes free after its own overhead. The original Pascal
example prints 42. Copy [demo.pas](demo.pas) and change `6*7` to `6*8`
to print 48. The runner requires compiler success and a directory entry for
each generated object. An invalid expression stops before loading or running
the program. The local archive stays intact when the runner saves a disk.

[Qualification and payload inventory](PASCAL-M-PREFLIGHT.md).

### Build a compact working ZIP locally

`prepare-pascal-spi.py` takes the original upstream SPI ZIP and the two
source notices linked in the [qualification receipt](PASCAL-M-PREFLIGHT.md),
each at the recorded source revision. It verifies all three inputs, keeps
the SPI boot layout and six guest files, and writes a new ZIP. The runner
checks the tape and raw disk against [the pinned member digests](spi-pascal-local.json).

```sh
python3 prepare-pascal-spi.py kim-1-sdcard.zip CPM65-LICENSE PASCAL-M-LICENSE pascal-local.zip
node run-native-pascal.mjs --save-image saved-pascal.img pascal-local.zip edited.pas
node run-native-pascal.mjs --reopen-image saved-pascal.img pascal-local.zip
```

To reproduce the downloadable bundle, put the pinned SDK license,
compiler-rt license and compiler-rt credits in a directory under the names
`LLVM-MOS-LICENSE`, `COMPILER-RT-LICENSE` and `COMPILER-RT-CREDITS`.
The [qualification receipt](PASCAL-M-PREFLIGHT.md) links those exact files.

```sh
python3 prepare-pascal-spi.py kim-1-sdcard.zip CPM65-LICENSE PASCAL-M-LICENSE rebuilt-pascal.zip \
  --distribution-notices /path/to/notices
cmp spi-pascal.zip rebuilt-pascal.zip
```

### Pascal-M on Corsham and K-1013

Use the original publisher ZIP from `fetch.sh` and select the interface
with `--drive`, or build a compact local archive with the recipe below. Each publisher ZIP carries the same `PINT.COM`,
`PASC.OBB`, and `PLOAD.COM` bytes recorded in the
[direct SPI receipt](PASCAL-M-PREFLIGHT.md). Compact releases with
notices are available for [Corsham](corsham-pascal.zip) and [K-1013](k1013-pascal.zip).
Check them against the [Corsham](corsham-pascal.json) and
[K-1013](k1013-pascal.json) manifests.

| Drive | Publisher ZIP | Usable guest memory | Free bytes reported by PINT | Free disk space before staging |
| --- | --- | ---: | ---: | ---: |
| `corsham` | `kim-1-sdshield.zip` | 52,992 bytes | 48,495 | 28 KiB |
| `k1013` | `kim-1-k1013.zip` | 52,736 bytes | 48,239 | 24 KiB |

The BDOS probe reported `30-FF` on Corsham and `30-FE` on K-1013,
where the second page is the exclusive end. The drives use distinct
boot tracks. A saved disk must be reopened with its original interface and
its matching publisher ZIP. Both interfaces export a 512,512-byte raw disk,
including K-1013, whose publisher ZIP contains an IMD image.

```sh
node run-native-pascal.mjs --drive corsham kim-1-sdshield.zip
node run-native-pascal.mjs --drive k1013 --save-image edited-k1013.img kim-1-k1013.zip edited.pas
node run-native-pascal.mjs --drive k1013 --reopen-image edited-k1013.img kim-1-k1013.zip
```

To build compact local copies, use the same pinned CP/M-65 and Pascal-M
license files as the SPI recipe. The floppy recipe keeps each drive's
paper tape, boot track and six guest files. The runner verifies the tape
and disk against the [Corsham](corsham-pascal-local.json) and
[K-1013](k1013-pascal-local.json) member digests.

```sh
python3 prepare-floppy.py corsham kim-1-sdshield.zip CPM65-LICENSE corsham-pascal.zip --pascal PASCAL-M-LICENSE
python3 prepare-floppy.py k1013 kim-1-k1013.zip CPM65-LICENSE k1013-pascal.zip --pascal PASCAL-M-LICENSE
node run-native-pascal.mjs --drive corsham --save-image saved-corsham.img corsham-pascal.zip edited.pas
node run-native-pascal.mjs --drive corsham --reopen-image saved-corsham.img corsham-pascal.zip
```

The [floppy source receipt](PASCAL-M-FLOPPY.md) gives the build commands
and verifies the boot loaders, BIOS and six guest files against the
publisher bytes.
