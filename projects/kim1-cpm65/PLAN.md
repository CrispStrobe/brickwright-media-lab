# Pascal-M on the KIM-1 CP/M-65 guest

Scope is an optional guest toolchain for the existing KIM-1 CP/M-65 machine, starting with direct SPI.
Media Lab owns reproducible media and guest execution. [Brickwright's plan](https://github.com/CrispStrobe/brickwright/blob/main/PLAN.md#pascal-variants-in-the-code-tab)
owns Machines, Controller, editable-source routing and admission of an immutable package. Start in
`projects/kim1-cpm65/` with Node 22, Python 3, unzip and a pinned bw-board checkout. Set `BW_BOARD_DIR` to its path.
Read the local [README](README.md) and [pinned CP/M-65 tree](https://github.com/davidgiven/cpm65/tree/ff7f5f938607195c562e53f0a4558086aab4663a).
Direct SPI has a memory probe, a user-local compact disk recipe and a guest
compile/save/reopen replay. The [qualification receipt](PASCAL-M-PREFLIGHT.md)
records the source rebuild and runtime notices. The downloadable bundle
and its manifest are in this directory. Brickwright download admission and
editable Code routing remain open.
The [floppy replay instructions](README.md#pascal-m-on-corsham-and-k-1013)
cover pinned publisher media and compact local recipes for Corsham and
K-1013. The [floppy receipt](PASCAL-M-FLOPPY.md) records the verified builds
and the downloadable bundles. Brickwright admission of the two floppy
downloads remains open.

## MEDIA-PAS-01 — Prove the available memory and identify the redistributable payload

- Run `node proof.mjs --minimal` on the three existing disks. Retain their hashes and boot/DIR/TYPE/rename/reopen results.
  The minimal disks carry CCP.SYS, BDOS.SYS and HELLO.ASM. The development disks add BEDIT.COM and ASM.COM.
  Fetch original inputs with `./fetch.sh /path/to/archives`. Use these pinned artifacts locally for comparison.
- On the direct-SPI profile in `profiles.mjs` and the actual KIM-1 from `proof.mjs`, run a small original
  guest probe using `BDOS_GETTPA` (42, symbols in upstream `include/cpm65.inc`). Capture lower and exclusive
  upper page and contiguous bytes after OS reservation. Upstream `src/arch/kim-1/kim-1-sdcard.ld` starts at
  `$2000` with a nominal end of `$A000` (32 KiB). The code in `kim-1-sdcard.S` probes for expanded RAM above `$9FFF`.
  The local manual describes RAM at `$0400–$16FF` and `$2000–$FFF9`. Neither physical range nor disk capacity
  establishes the running TPA. Upstream documents at least 36 kB free to run the compiler.
- Inspect the pinned `config.py` PASCAL_APPS mapping and `third_party/pascal-m/build.py`. Inventory PINT.COM
  (interpreter), PASC.OBB (compiler M-code), PLOAD.COM (loader), CP/M files, paper tape, example and all linked
  runtime/toolchain components individually. Include CP/M BSD-2-Clause and Pascal-M MIT notices, attributable
  LLVM-MOS runtime notices where applicable, source paths, build inputs and SHA-256 of each proposed file.
  The upstream bootstrap invokes FPC for the host cross-compiler. Check separately what is embedded in guest
  payloads and how each distributable artifact can be reproduced. Author the exercise source locally.
- **Done when** a receipt pins board/media/source, observed TPA, guest filenames, hashes, provenance and
  redistribution status. If compilation cannot fit, qualify execution of a small precompiled OBB separately
  on that configuration, or record the observed failure. Guest source compilation requires its own successful
  replay. Leave any item with unresolved terms out of the downloadable archive.

## MEDIA-PAS-02 — Build the optional disk and replay an edited program

- Requires MEDIA-PAS-01 for one drive. Extend `prepare-spi.py` and `minimal_disk.py` or add a companion recipe
  with an explicit allowlist, deterministic output, notice inventory and independent archive/image/file hashes.
  Give the Pascal disk its own filename and manifest. Confirm existing minimal/development ZIPs remain byte-identical.
  Start each execution from a fresh working copy. Extend `stage-source.mjs` for the Pascal guest filename and
  retain current ASM behavior, including refusal for unrepresentable text, full media and oversized input.
- Reuse the boot, TTY and save/reopen helpers from `run-native-asm.mjs`. On the actual guest execute
  `PINT PASC.OBB DEMO.PAS DEMO.OBP`, `PLOAD DEMO.OBP DEMO.OBB`, then `PINT DEMO.OBB`. Require fresh OBP and OBB artifacts at the respective compile/load stages
  and a return to the `A>` prompt after each command. Check exact output 42, edit the multiplication and
  obtain 48, and verify a malformed source cannot run a stale OBB. Reopen a saved raw disk on a fresh machine
  and rerun the saved OBB. Bound guest cycles and log TTY, compiled sizes, TPA, drive and guest timing.
- **Done when** the recipe and a documented Node command replay those results offline from reviewed inputs,
  `node --test stage-source.test.mjs` and the existing minimal boot proof pass, and a receipt provides the pin,
  archive hash, verified machine/drive/loader, exact output and failure limits to Brickwright. Send any reproducible device-model defect to the [bw-board owner](https://github.com/CrispStrobe/bw-board/blob/master/PLAN.md#g-pascal-guest-qualification-for-brickwright). The workbench
  retains its existing download policy and local-media alternative. Repeat the complete proof independently
  before advertising Corsham or K-1013, a smaller memory map, or CrispLib support.
