# ELKS on the 8086 PC-XT

Upstream: <https://github.com/ghaerr/elks> (GPL-2.0) — the Embeddable
Linux Kernel Subset, a genuine 16-bit Unix-like OS for the 8086/8088.
The official **v0.9.2** release floppy `fd1440-fat.img` boots on
Brickwright's `PCXT8086` profile. It mounts the FAT12 root filesystem
and reaches an interactive login. In **Machines → 8086 → ELKS on 8086**,
run the lesson, focus the Controller screen and log in as `root`.

Provenance (encoded in the manifest, pinned in `fetch.sh`):

- Upstream commit `e7a56a4334e0ef9a2261d1c2de54db31ba40fdf0`, tag `v0.9.2`
- Artifact: `fd1440-fat.img`, official GitHub release asset
- sha256: `637a1d07ac1b18c7e8fafbf64911ceaa5864a37c60e23878d498534ccaae366b`
- size: 1,474,560 bytes · OEM id `ELKSFAT1` · banner `ELKS 0.9.2`
- geometry: 80 cylinders × 2 heads × 18 sectors × 512 bytes/sector
- license: GPL-2.0 (kernel); elkscmd userland is a mix of free licenses,
  see the fetched `LICENSE`

## The one hardware quirk it needs

ELKS trusts the PC/AT convention that **INT 13h AH=08h returns the
floppy DRIVE TYPE in BL** (01h=360K … 04h=1.44M … 05h=2.88M). A plain
XT BIOS answers the geometry but leaves BL untouched; ELKS then indexes
`fd_types[BL-1]` with BL=0, reads a 256-byte sector size instead of 512,
and every disk block lands at the wrong LBA — the root directory comes
back garbage and `/bin/init` is never found ("No init"). So the manifest
declares the quirk `at-floppy-drive-type`, and the machine supplies BL
at INT-13h entry (an opt-in hook — it touches no receipt-pinned ROM or
core file). This is why ELKS boots here where a bare XT BIOS would
strand it.

## Run it

```sh
./fetch.sh          # downloads the official image + LICENSE, verifies sha256
```

Then hand `fd1440-fat.img` to the app's media panel (or bw-board's
`runI8086FloppyBundle(manifest, files, {romBytes})`) with the machine
set to `i8086` / `PCXT8086`. Verified machine-side by bw-board
`scripts/elks-media-proof.mjs`, which runs THIS manifest against the
fetched image and asserts the banner, the sized geometry and the root
mount.

## ELKS as a programming VM (interactive)

The release image is a **complete interactive Unix**, not just a boot: it
reaches a `login:` prompt (~40M instructions), and bw-board's
`scripts/elks-shell.mjs` logs in as `root` **over the emulated XT
keyboard** (`machine.keyIn` → 8255 port A + IRQ1, wrapped by
`src/interactive-console.js`) and runs commands — the headless form of
what the app's keyboard widget does live.

ELKS includes **ELKS BASIC** under the MIT license. From the guest shell,
start it with `basic`. The original disk can save and reload a program:

```basic
10 PRINT 6*7
SAVE "/bwtest.bas"
NEW
LOAD "/bwtest.bas"
RUN
```

This prints `42`. The machine proof reads `BWTEST.BAS` back from FAT12,
boots a fresh machine from the edited image, then loads and runs the
same listing again. Run it with the fetched, verified image:

```sh
BW_BOARD_DIR=/path/to/bw-board node proof.mjs --save-reopen
```

Use `ELKS_IMAGE` to point the proof at a copy stored elsewhere. It
uses an in-memory working copy of the floppy.

`/bin` is rich: a Nano-X windowing system (`nxterm`, `nxtetris`,
`paint`, `nxcalc`), games, audio (`play`), `vi`/`sed`/`tar`, and
`/bin/basic`. So ELKS is the lab's first fully **steerable** OS — the
same `keyIn`/framebuffer/audio surfaces a video+audio+keyboard widget
binds. (Component licences vary — the kernel is GPL-2, ELKS BASIC is MIT;
some optional tools carry their own terms and must be checked before use,
e.g. a bundled C compiler is not assumed free.)

## Edit and run in Brickwright

1. In **Machines → 8086**, run **ELKS BASIC**. The numbered sample opens in BAS and the PC/XT console opens in Controller.
2. Focus the Controller screen and enter `6` at the prompt. The sample prints `42`. Change `A*7` to `A*8` in BAS, run again, and enter `6` to get `48`.
3. Use **Save image** in Controller. To continue later, select **Open saved floppy…** in the ELKS BASIC row. This opens the disk's listing in BAS and boots that disk again. Changes made in the guest can be saved to **`/lesson.bas`** before exporting.

The lesson downloads and verifies the same pinned release floppy as **ELKS on 8086**. It builds a working copy with a startup script and a listing. Ordinary ELKS still boots to its login.

The headless lesson check builds the startup files, enters `6` via the XT
keyboard to get `42`, saves the multiplier edit inside BASIC, and cold
boots the saved floppy. The same input then gives `48` from the saved
listing. Run it from this directory after fetching the image.

```sh
BW_BOARD_DIR=/path/to/bw-board node proof-lesson.mjs
```

## Image and corresponding source

The app downloads the checksum-pinned image from the
[Media Lab ELKS media branch](https://github.com/CrispStrobe/brickwright-media-lab/tree/1ebf1392e2c31f58c90d0c849c20c57e16c02614/projects/elks).
This mirror supports cross-origin downloads and has the same SHA-256 as
the official release asset. The corresponding
[ELKS v0.9.2 source](https://github.com/ghaerr/elks/tree/e7a56a4334e0ef9a2261d1c2de54db31ba40fdf0)
identifies the kernel and userland licenses.

A symboled local build (kernel a.out + `system.map`) is kept separately
for gdb / cpu-differential tracing; it is a DIFFERENT binary from the
release and is not what this project fetches.
