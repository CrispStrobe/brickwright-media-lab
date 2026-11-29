# ACK language and platform plan — media and qualification

Date: 2026-11-29. Status: repaired candidate passes all eight original smoke
cells; broader BASIC floating probes remain failed; no consumer pin adoption
or additional repository.

The [cross-repository plan in Brickwright](https://github.com/CrispStrobe/brickwright/blob/main/docs/ACK-LANGUAGE-PLAN.md)
is the coordination document. This file owns media packaging, example programs
and the evidence required before offering a language/platform combination.
The existing [CrispStrobe/ack fork](https://github.com/CrispStrobe/ack) is the
compiler integration home; [davidgiven/ack](https://github.com/davidgiven/ack)
remains upstream. Keep those two identities in provenance records.

## What already exists

The committed `sieve.com`, `fact.com` and `sievemod.com` were built from the
adjacent Pascal, C and Modula-2 sources using upstream ACK revision
`7afa32a0a0f13e865fa2e8104e442689005cd627`. The [README](README.md) retains their
hashes and captured DOS XT/8086 output. The new fork fetch URL keeps that exact
compiler pin; it does not change those artifacts or establish a fresh run.

Brickwright also contains a Pascal HTTP compile service, a pinned ACK CP/M
build workflow, and a genuine CP/M Pascal fixture. Its recorded CP/M workflow
checks output and bounded termination on the Z80 bench. ACK's `cpm` backend
actually emits **8080** code, which runs on the Z80. DOS `.COM` and CP/M `.COM`
have different CPUs and service ABIs despite their shared extension.

| Evidence at the start of this plan | DOS `msdos86` / i86 | CP/M `cpm` / i80 on Z80 |
|---|---|---|
| ANSI-era C | Packaged factorial binary and captured output | No ACK C runtime proof established by this audit; SDCC C is a separate existing route |
| Pascal | Packaged sieve and correct numbers; captured run includes `OUTPUT` close error | Brickwright contains the real compiled fixture and bounded workflow assertion |
| Modula-2 | Packaged sieve and captured output | ACK platform supports compilation; execution remains to qualify |
| ACK BASIC | Upstream frontend exists; no packaged guest proof | Upstream frontend exists; runtime and numeric behavior remain to qualify |

These are **historical, program-specific observations**, not a fresh eight-cell
acceptance run, language conformance claim or deployed compile endpoint. The
strict probe added here rejects a correct marker followed by an error,
unsupported service, nonzero exit or exhausted instruction budget. Existing
output-only media acceptance remains distinct until the migration below lands.

The [2026-11-29 historical-artifact recheck](results/dos-recheck-2026-11-29.json)
adds fresh evidence for those same three DOS binaries on bw-board
`7edad380200f800fd42b4fee6c859d1cf908db33`: Pascal still reports `OUTPUT` close
error and exits **103**, C and Modula-2 exit 0, and all three report zero
unsupported services and bounded termination. The Pascal defect is therefore
open at that recorded engine revision; the prior missing-DOS-call explanation
was unconfirmed by that run. See the later repair evidence below and the
README for repeatable CLI commands. This historical recheck does not fill
the new eight-cell matrix.

## First complete matrix record — partial runtime acceptance

The [retained 2026-11-29 matrix](results/2026-11-29-matrix/README.md) now contains
both genuine GitHub CI compile artifacts, all 16 guest binaries and fresh strict
runtime receipts on public source revisions. Both the retained compiler
`7afa32a0a0f13e865fa2e8104e442689005cd627` and candidate
`4c4250cf8b02f724d8565f2fd86846278af1e777` compiled all eight language/platform
cells. They used the **same fixture/helper source at `4c4250c`**, independently
of the compiler revision.

The retained compiler passes **5/8** guest cells: DOS C and Modula-2, plus CP/M
C, Pascal and Modula-2. DOS Pascal emits the correct marker followed by an
`OUTPUT` close error and exits 103; DOS BASIC emits `LINE 0:ERROR 28: File not
found` and exits 255; CP/M BASIC prints `TRAP!` despite exit 0. The candidate
passes **6/8**: its DOS BASIC fixture also passes, while the Pascal DOS and BASIC
CP/M failures remain. The later runtime-repair record below diagnoses and
separates those failures; this first matrix remains unchanged.

Both run receipts correctly remain `passed: false`, with no source-provenance
failures, no unsupported services, no truncated output and bounded termination
for every cell. This records a complete experiment with failures; it does not
complete qualification of every route or promote the candidate compiler.
The results index binds the unmodified qualifier to public media-lab commit
`5964bb9da7ea2ed2b58a2ceee5233b51654d2970`, bw-board execution to
`7edad380200f800fd42b4fee6c859d1cf908db33`, and the clean Brickwright CP/M runtime
source to `5890b43a1f6be35bc40bc07ff65c8279bed70db2`.

## Runtime repairs and fresh comparison

The [preserved repair experiment](results/2026-11-29-runtime-repair/README.md)
uses public source revisions and keeps every original receipt and binary.
The repaired DOS engine `f9164caa` fixes standard-handle close/duplicate
lifetimes, demonstrated by the same Pascal bytes changing from exit 103 to
exit 0. Its 40 focused tests include eight cases that failed before the fix.
The repaired compiler `3c843306` lowers integer `FOR` entry and boundary
comparisons without double-precision operations. Floating lowering and
integer increment behavior are unchanged.

The original retained matrix improves from **5/8 to 6/8** on the repaired
engine; the original earlier candidate improves from **6/8 to 7/8**. Fresh
candidate artifacts pass **8/8** with the repaired engine, and **7/8** with
the old engine, where only Pascal cleanup fails. A fresh retained rebuild
also passes **6/8** on the repaired engine. This separates the two repairs.

The final hosted build compiled all **40** requested programs: eight smoke
cells and twelve additional BASIC cases for each compiler. Candidate BASIC
receipts show **4 integer regression passes**, **4 overflow-wrap limitation
observations**, **2 expected CP/M floating traps**, and **2 failed DOS floating
probes**. The broader receipt remains `passed: false`. The retained broader
suite has zero regression passes, ten failed cells and two expected CP/M
floating controls. No limitation or unsupported control is a capability pass.

A bounded read-only trace locates the DOS floating failure before the changed
integer-loop path. The first double loop stays at `1.5` despite an attempted
`+0.5`: this 8086 profile consumes 8087 ESC instructions without floating-point
execution. The retained compiler reproduces that behavior after its explicit
sidecar control. Later floating/coercion statements are never reached and
remain unvalidated; the ordinary broader receipts remain failed.

The retained DOS BASIC startup failure is separately traced to its missing
`.bas.d` sidecar. Mounting an empty file is an explicit diagnostic control;
it does not change standalone acceptance or add a service dependency. The
candidate's earlier DATA-in-program change removes that dependency.

The first overflow fixture attempt contained a colon inside a REM comment,
which the compiler parsed as a statement separator. The original failed
archive and receipts remain available alongside the successful comment-only
correction. `qualify-basic-for.mjs` validates the independent twelve-cell
suite; seven receipt-consumer tests now run in media CI. The original
eight-cell consumer and oracle remain unchanged.

The three unchanged historical packaged programs also pass exact-output,
exit-zero replay on the repaired engine. Offered media, compiler/engine pins
and the service/client route have not been promoted by these experiments.

## Decisions and boundaries

1. Keep the present repositories. Compiler changes and reproducible build
   helpers live in `ack`; no separate language-service repository is needed.
2. Start with host compilation to `msdos86` and `cpm`, sharing the compiler
   frontend selection but keeping platform metadata explicit throughout.
3. Treat ANSI-era C, ACK Pascal, Modula-2 and ACK BASIC as specific language
   profiles. ACK is not a substitute for GCC, SDCC or cc65 on our MCU routes.
4. **CP/M floating point is unsupported by ACK's platform runtime**; its
   [platform README](https://github.com/CrispStrobe/ack/blob/7afa32a0a0f13e865fa2e8104e442689005cd627/plat/cpm/README)
   says attempts terminate. Use integer fixtures first, but do not assume an
   integer-looking BASIC program avoids floating point inside the BASIC
   runtime. Compile success and guest success are separate gates.
5. Preserve BBC BASIC as a distinct family. CrispBASIC's BBCSDL interpreter,
   qualified BASIC-to-C99 compiler, BBC BASIC Z80, PicoBB and Microsoft BASIC
   6502 already serve different purposes. ACK BASIC does not promise BBC
   `PROC`, VDU, precision, graphics or source compatibility. CrispBASIC C99
   output cannot be declared ACK ANSI C compatible without a separate lowering
   and runtime profile.
6. Keep original source, compiler and runtime revisions, build commands,
   hashes, CPU/ABI selection, actual console output and failure reasons with
   every new qualification record. A registry flag or filename is insufficient.

## Repository responsibilities and landing order

| Existing repository | Responsibility |
|---|---|
| `CrispStrobe/ack` | Maintain the fork, upstream provenance, reproducible two-platform build, deterministic four-language fixtures and compile receipts |
| `brickwright` | Canonical plan, host service, request validation, explicit language/platform/ABI metadata, source editor and route gating |
| `bw-board` | CPU and DOS execution behavior; diagnose real guest failures and retain narrow regression fixtures |
| `brickwright-media-lab` | This plan, source/binary packaging, strict runtime receipt consumer, retained qualified examples and learning activities |
| `crispbasic` | BBC BASIC runtime and its qualified C99 compiler; any future C89/ACK experiment must preserve separate numeric and library guarantees |
| `stc-compiler` | Existing MCU/GCC/SDCC/cc65 toolchains and actual production revision reporting; ACK does not replace these routes |
| `sb3-creator` | Future qualified source generation or round trips only after the relevant language profile is specified |

Land and pin the ACK build/fixture helper first. Consume that exact compiler
revision from the service and media recipes. If a guest exposes an emulator
defect, land its minimal fixture/fix in `bw-board` before bumping Brickwright's
engine pin. Retain runtime receipts next; enable editor choices only after
their exact compile-and-run path and deployment have passed. A deployed URL
must be checked separately from source-level readiness.

## Stage 0 — record the plan and start qualification

- [x] Preserve the three historical DOS artifacts, hashes and source programs.
- [x] Point the existing reproduction recipe at `CrispStrobe/ack` without
  changing `7afa32a0a0f13e865fa2e8104e442689005cd627`.
- [x] Add `qualify.mjs` to consume the fork's eight-cell compile manifest and
  execute each successful artifact using an explicit CPU/service ABI.
- [x] Add focused checks for incomplete/duplicate matrices, ABI confusion,
  artifact tampering, path escape and output-only false passes.
- [x] Build ACK at the selected pinned source with a recorded build receipt.
- [x] Produce the eight compiler results and inspect every failed or blocked
  cell; retain full diagnostics rather than calling an absent artifact a skip.
- [x] Run all produced artifacts through the strict probe and retain the
  resulting run receipts, including the actual failures. Both compiler matrices
  and all binaries are retained in `results/2026-11-29-matrix/`.

The fork's deterministic `examples/brickwright/smoke.{c,p,bas,mod}` fixtures
sum integers 1 through 10 and print `ACK smoke ok` only on success. They are
owned there so the compiler and media repositories do not drift into two
different definitions of the same acceptance program. The media probe expects
the exact line, a zero exit code, bounded termination, no unimplemented
services and untruncated output. It creates fresh machine state per cell.

### Reproduce the new qualification

Use the fork's `doc/BRICKWRIGHT-PLAN.md` for prerequisites and its
`scripts/build-brickwright.py` for a recorded `msdos86` + `cpm` staging tree.
Then, using the resulting staging `bin/ack` and its `ACKDIR`:

```sh
# In the ACK fork; choose an output directory outside tracked media files.
python3 scripts/brickwright-smoke.py --ack /path/to/staging/bin/ack --output /path/to/ack-smoke

# In brickwright-media-lab; source checkouts are explicit inputs.
node projects/ack/qualify.mjs \
  --manifest /path/to/ack-smoke/manifest.json \
  --bw-board /path/to/bw-board \
  --brickwright /path/to/brickwright \
  --ack-source /path/to/ack \
  --output /path/to/ack-smoke/run-manifest.json

# Focused validation of the receipt consumer (no cross-compiler required).
node --test projects/ack/qualify.test.mjs
```

The compile receipt and run receipt remain separate. The latter records its
input manifest digest, compiler provenance, checkout revisions/dirty state,
artifact digests, machine result, service report, output and failures. Exit 0
means all eight cells passed this **integer console fixture** with clean,
matching compiler/fixture/runtime source identity; exit 1 means one or more
cells failed, were blocked or lack clean qualification provenance, and exit 2 means configuration or
manifest validation failed. It does not qualify file I/O, floating point,
booted DOS/CP/M, the browser editor, physical hardware or a production service.
An unreceipted external compiler is rejected, even if it can produce binaries:
compiler revision and the complete staged toolchain identity must be recorded
and verified. The consumer checks each language's canonical source path and
hash against both the compile receipt and `--ack-source`, and binds commands
and artifact paths to their language/platform cell. It reports `executionPassed`
separately from `passed`: dirty compiler/fixture inputs or dirty/unrecorded
runtime executable sources need a clean pinned reproduction before promotion.
Unrelated documentation edits are recorded but do not invalidate clean runtime
source. This is reproducible development evidence, not a signature or an
independent proof that an arbitrary externally supplied receipt is truthful.

### Initial local validation, 2026-11-29

The three focused consumer tests pass: grid/provenance/ABI validation,
output-versus-termination failure controls, and artifact tampering/path escape.
Node and shell syntax checks pass. The historical DOS binaries were executed
again and their receipt is linked above. A hand-encoded 8080 console program
and an infinite-loop negative control also exercise the CP/M adapter; these
validate the adapter and do **not** count as ACK compiler or language evidence.

The initial local build of pinned ACK reached target runtime construction but
could not finish in the development workspace: ACK's host assembler uses libc
`tmpfile()`, which requires the absent `/tmp` there and ignores the configured
`TMPDIR` for that call. No compiler source patch was used to evade that limit.
The later [successful hosted build](https://github.com/CrispStrobe/ack/actions/runs/46232485163)
compiled the genuine binaries now retained here. Both resulting matrices were
then executed by the unchanged strict probe; their failures remain explicit.

Do not replace `brickwright-media.json` or its three committed binaries with
new fixtures until fresh receipts have been reviewed. The new probe is invoked
explicitly rather than silently replacing the established project verifier.
Once the fork helper is landed, pin its commit in a dedicated CI job that
builds, compiles, runs, and uploads both receipts. That CI hookup is still open.

## Stage 1 — complete the useful DOS/CP/M package

- [x] Repair the measured Pascal DOS cleanup failure and retain unchanged-byte
  evidence on a public engine candidate; landing and consumer adoption remain.
- [ ] Qualify integer arithmetic, branches, loops, procedures and console
  input for each accepted language/platform cell, then add range/bounds cases.
- [ ] Add file write/read/close/fresh-machine readback fixtures independently;
  CP/M sector-sized storage and DOS file handles need their own assertions.
- [ ] Test advertised numeric profiles. Keep CP/M float unsupported; record
  DOS float/FPU dependencies rather than inferring them from integer tests.
- [ ] Store new binaries only with exact sources, compiler receipt, checksums,
  redistribution notices and reviewed runtime receipt. Extend the media
  manifest only for those precise accepted cells.
- [ ] Add a learning activity comparing one algorithm across ANSI C, Pascal,
  Modula-2 and ACK BASIC: edit, compile, inspect machine output, run, and save.
- [ ] Qualify the same fixture through the actual Brickwright service/client
  path; metadata must prevent a CP/M binary from being sent to the DOS runner.

## Later platform experiments — separate acceptance gates

| Candidate | Reason to consider it | Gate before a media claim |
|---|---|---|
| `pc86` | Bootable 8086 floppy output | Startup, BIOS/floppy integration and tiny-model memory; limited console syscalls; floating point requires FPU |
| `msdos386` | 32-bit DOS programs | Real DPMI host loading and ACK-specific execution; start integer-only; float requires FPU, and our finite CWSDPMI proof does not qualify general DPMI |
| Native ACK inside Minix | In-guest development activity | Inspect tools/libraries in the exact booted image, compile a source file, execute and save/read back; a shell banner alone is insufficient |
| Planned 68000 SBC | Possible reuse of ACK's 68000 backend | Machine/ROM/RAM/console first, then custom startup and `libsys`; `minix68k` is OS-bound, `linux68k` requires 68020 and Linux |
| Host ACK compiled to WASM | Local/offline browser compilation | Worker/process-driver adaptation, virtual filesystem, compiler assets, size/startup budget and native-output parity; this is not an existing port |
| EM22 execution | A different portable educational target | Separate EM runtime and acceptance work; upstream examples currently omit Pascal because of library symbol conflicts |

Upstream also lists Linux i386, 68020, MIPS32r2 little-endian and PowerPC,
old OSX i386/PowerPC, PDP-11 Unix V7 and Raspberry Pi **VideoCore IV GPU**.
The existence of a CPU or a similarly named board in our repos does not supply
those operating-system ABIs. ACK's `rpi` target is not RP2040, ARM or Pico, and
its example matrix is C-only. These are inventory items, not supported media
destinations. No ready ACK route was identified for our 6502, 8051, AVR,
Cortex-M/Pico/STM32, ARM64, RISC-V, Xtensa or LEGO H8 targets.

## Completion evidence and maintenance

Before changing a cell to offered/verified, link the source commit, exact
compiler build receipt, artifact digest, accepted runtime receipt and the
client/service end-to-end result. Keep a failure visible when a compiler builds
but its output traps, prints a runtime error or asks for unsupported services.
Use the target's OS ABI, CPU variant and language profile as part of its
identity; a broad `supports BASIC` or `.COM` badge is insufficient.

This change includes infrastructure, documentation, the original failed
compile/runtime matrices and the subsequent repair comparison. It leaves
offered media, historical samples, browser route readiness and live deployment
unchanged. Remaining language, numeric, file-I/O and service/client gates
still need their own evidence.
