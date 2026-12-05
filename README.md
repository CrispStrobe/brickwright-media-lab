# BrickWright Media Lab

Free/libre software and media for BrickWright's simulated machines —
whole operating systems, compilers and programs under GPL, BSD, MIT,
MPL, Apache, zlib or public-domain terms — kept OUT of the MPL/MIT
application tree on purpose, and delivered the honest way: with sources,
licenses and build scripts, fetched **only when a user asks for them**.
The strictest case (GPL) sets the rule the whole repo follows; permissive
projects simply carry their own lighter terms.

## How this works

- The BrickWright app itself contains none of this code or data. Its
  media system (`describeMedia`/`applyMedia`) loads ROMs, SD images,
  tapes, floppies and snapshots the user provides.
- Each project here is a directory carrying **its own upstream
  license** (GPL-2.0, GPL-3.0, BSD, MIT, …), a `README.md` with
  provenance, a
  `fetch.sh` that downloads artifacts from the upstream source, and a
  `brickwright-media.json` manifest mapping files to media slots —
  drop the resulting bundle onto the app's media panel and the machine
  runs it.
- This repository as a whole is a **mere aggregation**: projects keep
  their individual licenses; repo-level files are GPL-3.0-or-later.
- Nothing here is linked into, imported by, or shipped with the app.
  The app can OFFER these bundles by URL the way a browser offers a
  download — the user's click is the distribution event, and what is
  distributed is this repo's honestly-licensed content.

## The manifest is executable

bw-board ships `runMediaBundle(manifest, files)` — one call from a
project's `brickwright-media.json` + fetched files to a running
machine (config realized, documented preload writes applied, slots
loaded, entry set). The Bad Apple and tron manifests below are
verified against it in bw-board's own suite.

Bootable-OS floppies (the `i8086` machine) run through the sibling
`runI8086FloppyBundle(manifest, files, {romBytes})` — same manifest
shape, plus a floppy geometry and per-OS hardware quirks — so a real
kernel boots from its release image. ELKS and Minix below are verified
against it (`scripts/elks-media-proof.mjs`).

DOS *programs* (a `.com`/`.exe` compiler, interpreter or game — the F83
and Small-C projects) are not boot floppies: they load on the 8086 DOS
service layer via bw-board `scripts/run-dos.mjs`, which streams their
output. Each such manifest carries a `program` block naming the tool and
preset, and its `expect` strings are what the program prints.

A manifest may also declare its **screen**: an optional `widgets` array with
a `simplevga` display marked `"source": "video"`. In the GUI the machine's
framebuffer (`runner.video()`) is mirrored into that widget in the **Widgets
pane** — a machine's screen is a widget, exactly as an LED on a wired board is.
The ELKS manifest declares one; a machine with no display card omits it (its
output then shows only in the Debug instrument). The CLI ignores the field. See
[`docs/MACHINE-MANAGER-DESIGN.md`](docs/MACHINE-MANAGER-DESIGN.md) §4.2.

For the x86 CLI, GUI, disk formats and debugger limits, use the [board user paths](https://github.com/CrispStrobe/bw-board/blob/master/docs/X86-USER-PATHS.md) and [Lite user paths](https://github.com/CrispStrobe/brickwright-lite/blob/main/docs/X86-USER-PATHS.md). Project manifests and fetched files do not establish installed-app qualification, automatic DOSBox ZIP extraction or ISO/CD support. Each project's proof and stated limits remain separate.

To run the CLI checks for specific projects, repeat `--project` with their
directory names. Add `--fetch` to download missing pinned assets. The verifier
checks local inputs declared as filenames, `file` descriptors or relative
`url` descriptors before it starts a proof.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --fetch --project f83 --project volksforth
```

Add `--json` to write the report to stdout and keep progress on stderr.
The report lists each result and skip reason. Successful rows identify whether
they used a project proof, an archive integrity check, or the DOS runner.

Use a path relative to `projects/` for a nested entry. The x86 benchmark
collection reports its asset checks separately from the Native 386 Sieve,
TOPBENCH and Whetstone validation guest runs. The older 8086 Whetstone
build remains listed with its qualification status.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --json --project x86-benchmarks/native-sieve
```

## Projects and documented evidence

The rows below describe different stages: fetched, booted, interactive, or a
completed activity. Each project's README and proof own its precise boundary.
For the next learner-facing activities and their priorities, start with
[Learning experiences](docs/LEARNING-EXPERIENCES.md).

| Project | Machine | Status |
|---|---|---|
| ben-eater-bad-apple | eater6502 @5 MHz + sdcard(CA2 clock) + framebuffer | **Plays** — verified machine-side (bw-board `scripts/badapple-proof.mjs`) |
| tron-0xf | zx48 | **Plays** — the 48K acceptance title |
| blinkenrocket-firmware | attiny88 + 788AS matrix | **Boots** — pixel-identical boot glyph under emulation |
| steamboat-willie | eater6502 (same rig as Bad Apple) | Fetchable data and player source; the specific decoder/data pairing has not yet been proved on this machine. See the project README for provenance. |
| ms-basic-6502 | eater6502 (W65C51 ACIA console @ $5000) | **Boots to interactive BASIC** — MIT Microsoft BASIC V1.1, ca65-built ROM; prints the banner + `OK` and runs programs over the ACIA (`projects/ms-basic-6502/proof.mjs`). ROM reproduces byte-for-byte from the pinned source (`fetch.sh`) |
| [6502 animation workshop](projects/6502-animation) | Eater 6502; 100×64 framebuffer, 128-byte rows | **Editable activity** — original animation source, encoder, guest ROM player, and complete-frame checks. Editing a frame changes actual guest pixels. This first package reads its animation from ROM. |
| [Tali Forth 65C02](projects/tali-forth-65c02) | 65C02; ACIA $5000, VIA $6000, reserved framebuffer $3000 | **Interactive Forth** — define and redefine words, inspect variables, draw through real guest stores, and change an output port. Pinned public-domain upstream, reproducible ROM, interactive/script CLI, and bounded proof. |
| [ACE KIM](projects/ace-kim) | 65C02 + KC keypad + 16×2 LCD | MIT firmware, verified boot and keypad editing |
| [KIM-1 expansion demos](projects/kim1-expansion-demos) | KIM-4 + K-1008 + programmable memory | Original paper tapes, map and sector image |
| [CP/M-65 on KIM-1](projects/kim1-cpm65) | SPI SD, Corsham DSK or K-1013 IMD | Verified upstream downloads and real boot to the CP/M prompt |
| [Pascal-M on CP/M-65](projects/kim1-cpm65#pascal-m-on-the-direct-spi-guest) | KIM-1 direct SPI SD | [Downloadable toolchain and example](projects/kim1-cpm65/spi-pascal.zip) with guest compile, run and saved disk replay |
| [Programmable memory card](projects/kim1-memory-card) | Physical KIM-1 Pico card | Pinned firmware and memcfg source |
| [Corsham xKIM](projects/kim1-xkim) | KIM-1 expansion ROM | Pinned GPLv3 source |
| elks | i8086 / PCXT8086 (BIOS + µPD765 + 8237 + 8259) | **Interactive Unix** — boots to a shell; steered by keyboard (`scripts/elks-shell.mjs`), programmed in-OS via bundled ELKS BASIC (MIT). Boot verified by `scripts/elks-media-proof.mjs` |
| [elks-desmet-c](projects/elks-desmet-c/README.md) | i8086 / PCXT8086, ELKS 0.9.2 | Native C qualification with compile, link, keyboard edit, rebuild and compiler error checks |
| minix-1.7 | i8086 / PCXT8086 | **Boots** — BSD-3 combo floppy reaches the Minix boot monitor; ships ACK (native C/Pascal/Modula-2) once the kernel starts |
| minix-2.0 | i80386 free-BIOS (LGPL Bochs BIOS, no proprietary ROM) | **Interactive Unix** — BSD-3 Minix 2.0.4 boots in 16-bit protected mode to a multiuser `login:`, logs in `root`, runs shell commands (the 386 tier the 8086 could not reach) |
| ms-dos | i80386 free-BIOS | **Boots to banner** — genuinely-MIT Microsoft Multitasking MS-DOS; prints the real "MS-DOS version 4.00 … Microsoft Corp." banner, then the beta core halts at Internal Error 4560 before a prompt (full prompt = build v4.0 from source) |
| opengem | i80386 + DOS + VGA/mouse | **OpenGEM 7 RC3 desktop** — boots from Machines on a checked FreeDOS floppy with VGA and PS/2 mouse input in Controller |
| f83 | i8086 DOS layer | **Runs** — public-domain Forth-83; prints its banner and enters the interpreter (bw-board `run-dos.mjs`) |
| small-c | i8086 DOS layer | **Runs** — public-domain K&R C compiler; `cc.exe` compiles and emits 8086 assembly on the machine (bw-board `run-dos.mjs`) |
| fe-dos | DOS service, **80186 variant** | **Runs** — MIT fe (rxi), a tiny Lisp with closures, macros, and garbage collection. `FE.EXE` reads `PROG.FE` and produces the arithmetic/factorial/Fibonacci output documented in the project. The pinned build is reproducible; strict 8086 CPU compatibility is not claimed. |
| tcl-dos | DOS service, **80186 variant** | **Runs** — MIT partcl, with command substitution and procedures; the project records arithmetic and recursive factorial output and a reproducible build. |
| volksforth | i8086 DOS layer | **Runs** — BSD-2 Forth-83; prints its banner and the Forth `ok` (bw-board `run-dos.mjs`) |
| freedoom-fastdoom | i80386 + FreeDOS + VGA | GPL-2 engine source + BSD-3 game data; the selected prebuilt engine's component review and guest execution remain pending. See the [project status](projects/freedoom-fastdoom/README.md#what-runs-and-where). |
| [ack](projects/ack) | i8086 DOS / 8080 CP/M on Z80 | Repaired compiler and engine candidates pass **8/8 integer-console smoke cells**; broader DOS floating probes remain failed. All three unchanged historical DOS samples exit 0 on the repaired engine. [Original and repair receipts](projects/ack/README.md); [plan and adoption gates](projects/ack/PLAN.md). |
| cpm-software | z80 CP/M layer | **Runs** — BSD-2 libre CP/M 2.2 programs written for BrickWright: `sieve.com` (a real SDCC-compiled C program, primes < 50) and `hello.com` (pasmo asm). A `.COM` in the `com` slot runs interactively on the CP/M layer (the path lite boots BBC BASIC on); `build.sh` rebuilds both from source byte-for-byte. Also runs on the real CP/M 2.2 boot (`scripts/cpm-smoke.mjs`) |
| bbc-basic-z80 | z80 CP/M layer | **Runs** — zlib R.T. Russell BBC BASIC (Z80) v5.00, the generic CP/M `.COM`, shipped unmodified from rtrussell/BBCZ80. Boots interactively via `runMediaBundle` over the BDOS console shim (`com` slot at 0x0100): prints its `BBC BASIC (Z80) Version 5.00 / (C) Copyright R.T.Russell` banner, computes `PRINT 2+2` → `4`, runs a stored FOR/NEXT loop. Boot proven by `projects/bbc-basic-z80/proof.mjs`; `fetch.sh` verifies the binary byte-for-byte against the pinned upstream. The interpreter lite boots as its built-in BASIC default |
| alice-pascal | i80386 free-BIOS + FreeDOS | **Runs** — Artistic-1.0 ALICE: The Personal Pascal (1985); on booted FreeDOS it reaches its main menu / editor (needs a real DOS for the PSP `.suf`-overlay path, which `run-dos` lacks) |
| riscv32-linux | riscv32 (RV32IMAC, Sv32, SBI, PLIC, 16550A; 64 MiB) | **Interactive Linux** — Linux 6.1.188 + BusyBox boot to a shell prompt and answer `uname -a` over the UART (bw-board `runRiscvLinuxBundle`, `test/linux-riscv/lesson.mjs`). The binaries are mirrored on branch `media/riscv32-linux-v1` with their complete corresponding source as assets of release `riscv32-linux-v1` |
| [pico-logo-rp2040](projects/pico-logo-rp2040/README.md) | RP2040, UART0 | **Build and import** — generate Hello and Parcel UF2 images and checksum-bearing Machines manifests. The headless emulator checks UART output, interactive input, diagnostics and tampered media. |
| picobb-rp2040 | rp2040 (rp2040js; UART0 PL011 console @ 0x40034000) | **Interactive BASIC and saved-program readback** — canonical `runRp2040Bundle`, reproducible formatted LittleFS image, and SAVE/LOAD/RUN in a fresh machine retaining only flash. A clean-image negative control confirms the file is absent initially. `SOUND=NONE` keeps execution on core0. |
| [Whetstone validation](projects/x86-benchmarks/whetstone-validation) | Native experimental i80386 DOS shim; software floating point | **Validated execution** — exact pinned executable completes all ten numeric modules, exits 0, and reports no unsupported services. Manifest and consumer select the qualified native route; retained results are functional emulator evidence. |
| ubasic-dos | DOS service, **80186 variant** | BSD-3-Clause uBASIC; the project records the selected arithmetic/control-flow programs and reproducible build. |
| forth-dos / forth-cpm | DOS **80186 variant** / Z80 CP/M | Separate native Forth packages with their own manifests and I/O proofs; see each project for the accepted input and peripheral operations. |

The [ACK language and platform plan](projects/ack/PLAN.md) coordinates ANSI C,
Pascal, Modula-2 and ACK BASIC across DOS/CP/M with the existing ACK fork and
Brickwright service. Its new compile-receipt consumer records runtime
qualification separately from the three already packaged DOS programs.

## Machine Manager (design)

[`docs/MACHINE-MANAGER-DESIGN.md`](docs/MACHINE-MANAGER-DESIGN.md) — the config-driven machine model (a machine is a manifest), the wired-vs-functional axis, the three surfaces (quick-picker / manager / “…” editor), config-vs-image storage for hundreds of machines, importers, and how the code-tab languages + media bundles bind to a configurable machine.

## Running the machines

[`docs/RUNNING.md`](docs/RUNNING.md) is the how-to for actually running these —
on the command line (bw-board's `elks-shell.mjs` / `run-dos.mjs` /
`run-i80386-free-bios-freedos.mjs`) and in the browser (lite's debug panel:
load a floppy OS into the i8086 machine's Floppy slot and steer it live).
The project-specific proofs distinguish CLI execution, browser/app integration,
input, and persistence. A fetched image or booted firmware does not establish
that every guest works. The Linux RV32 and KIM projects have their own routes;
the real CP/M 2.2 browser disk workflow remains a documented integration task.

## The matrix

[`docs/MATRIX.md`](docs/MATRIX.md) is the one-page overview — every emulated CPU
× documented OS/program execution × compiler host/target distinctions. The
emulated RV32 Linux machine is implemented; the Tang Nano soft-core hardware
plan remains a separate substrate with separate proof requirements.

## Candidates & roadmap

[`docs/CANDIDATES.md`](docs/CANDIDATES.md) is the full ledger — every free OS,
language and firmware evaluated, with its license, CPU tier, and honest status
(runs here / packaged / build-required / cross-only / blocked). The 8086/XT
uses `buildBios`; the documented free x86 AT route uses Bochs legacy BIOS and
VGABios. SeaBIOS is a distinct compatibility candidate, not a prerequisite for
the already working free-AT route.

[`docs/LEARNING-EXPERIENCES.md`](docs/LEARNING-EXPERIENCES.md) turns that inventory
into a delivery plan: original 6502 animation, live Tali Forth, a complete CP/M
programming workflow with Cowgol, CHIP-8, storage fault experiments, interactive
fiction, and kernel/scheduling lessons. The animation and Tali activities are
implemented CLI packages, and PicoBB now proves fresh-machine saved-program
readback. The document distinguishes these delivered stages from the remaining
proposals. [The integration record](docs/INTEGRATION-2026-11-27.md) records the
branch decisions and validation for this delivery.

## Adding a project

One directory: upstream LICENSE copied verbatim, README with source
URL + what was changed (usually: nothing), fetch.sh, manifest. Big
binaries stay upstream when upstream serves them; this repo may also
carry built artifacts WITH their corresponding sources, as the GPL
requires.
