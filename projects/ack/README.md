# ACK — retro C, Pascal, Modula-2 and BASIC

Upstream: <https://github.com/davidgiven/ack> — the **Amsterdam Compiler
Kit**, © 1987–2005 Vrije Universiteit Amsterdam, **BSD-3-Clause**
(license in the repo's `Copyright` file, copied here as `COPYING.ACK`).

Maintained integration fork: <https://github.com/CrispStrobe/ack>. The existing
binary recipe now fetches that fork at the **same historical upstream commit**;
it does not upgrade the compiler or replace the shipped binaries. The
[language and platform plan](PLAN.md) records the eight-cell DOS/CP/M
qualification work and the longer-term candidates. `qualify.mjs` consumes the
fork's compile receipt and records actual guest results separately.

ACK is a complete cross toolchain with first-class front ends for **ANSI
C, Pascal, Modula-2 and Basic**. Its `msdos86` platform emits **i86
MS-DOS `.COM`** programs. This provides an open-source host compiler for
Pascal and other languages whose output executes on the 8086. The compiler
itself runs on a modern host. Each guest program still needs its own runtime
acceptance. The engine repair below resolves the measured Pascal cleanup
failure; numeric and I/O behavior still need their own qualification.

This is the complement to the [Small-C](../small-c) project: Small-C's
*compiler* is itself a 16-bit DOS program; ACK's compiler is a host tool
whose *output* is the 8086 program. Both put a libre language on the
machine.

## Repaired DOS/CP/M candidate, 2026-11-29

The [runtime-repair evidence](results/2026-11-29-runtime-repair/README.md)
preserves a second experiment at exact published revisions: ACK candidate
`3c843306` and bw-board `f9164caa` pass **8/8 original integer-console smoke
cells**. DOS standard-handle lifetimes now allow Pascal to close stdout and
exit successfully; ACK integer `FOR` comparisons avoid the unsupported
double-precision runtime on CP/M.

| Artifact set | Original engine | Repaired engine |
| --- | --- | --- |
| Preserved retained ACK `7afa32a0` | 5/8 pass | 6/8 pass |
| Preserved earlier candidate `4c4250cf` | 6/8 pass | 7/8 pass |
| Fresh repaired candidate `3c843306` | 7/8 pass | **8/8 pass** |

A fresh retained-compiler rebuild also produces **6/8** on the repaired
engine. The retained DOS BASIC program still needs a `.bas.d` sidecar;
the ordinary standalone fixture remains failed. CP/M BASIC still traps with
that compiler. Neither compiler nor consumer engine pins have been changed.

The separate twelve-cell BASIC suite records **four integer-loop regression
passes**, four observed overflow-wrap limitations, two expected CP/M floating
traps, and **two DOS floating-loop failures** for the repaired candidate.
Its overall receipt remains failed. The corrected hosted build compiled all
40 programs across both compiler revisions; raw archives, binaries, compile
receipts, guest receipts and the first failed fixture attempt are retained.
The unchanged historical Pascal, C and Modula-2 programs also all exit 0 on
the repaired engine with exact output checks.

## Original DOS/CP/M matrix, 2026-11-29

The [complete retained evidence](results/2026-11-29-matrix/README.md) contains
real CI-generated binaries, original compile manifests, strict runtime
receipts and exact source identities for both compilers:

| Compiler | Compilation | Strict guest result |
| --- | --- | --- |
| Retained `7afa32a0a0f13e865fa2e8104e442689005cd627` | All 8 cells pass | **5/8 pass**, 3 fail |
| Candidate `4c4250cf8b02f724d8565f2fd86846278af1e777` | All 8 cells pass | **6/8 pass**, 2 fail |

With the retained compiler, DOS C and Modula-2 and CP/M C, Pascal and Modula-2
pass the exact integer-console fixture. DOS Pascal still fails at `OUTPUT`
close with exit 103, DOS ACK BASIC fails with `LINE 0:ERROR 28: File not found`
and exit 255, and CP/M ACK BASIC prints `TRAP!` even though it exits 0. The
candidate also passes DOS BASIC; the other two failures remain. Both overall
runtime receipts therefore remain failures. Every run terminates within its
budget and reports no unsupported services or output truncation.

These results preserve the same four fixture sources at ACK fork `4c4250c`
while varying the compiler revision. The candidate has **not** replaced the
retained pin. That original result directory is separate from the offered media
manifest and the three historical binaries below. This is a narrow integer
console test, not general language, file-I/O, floating-point or live service
qualification.

## Historical DOS examples

The three sources in `samples/` were compiled with ACK
(`ack -mmsdos86 -O`) at the pinned commit below, and each **runs on the
bw-board 8086 DOS service layer** (`scripts/run-dos.mjs --preset xt`).
Captured output:

**Pascal** — `samples/sieve.p` → `sieve.com`

```
$ node scripts/run-dos.mjs sieve.com --preset xt --max 6000000 --quiet
Primes up to 50:
   2   3   5   7  11  13  17  19  23  29  31  37  41  43  47
done.
sieve.p, 27: file OUTPUT: close error
```

**C** — `samples/fact.c` → `fact.com`

```
$ node scripts/run-dos.mjs fact.com --preset xt --max 6000000 --quiet
Factorials, compiled by ACK, running on the 8086:
1! = 1
2! = 2
3! = 6
4! = 24
5! = 120
6! = 720
7! = 5040
8! = 40320
```

**Modula-2** — `samples/sieve.mod` → `sievemod.com`

```
$ node scripts/run-dos.mjs sievemod.com --preset xt --max 6000000 --quiet
Primes up to 50, from Modula-2:
   2   3   5   7  11  13  17  19  23  29  31  37  41  43  47
done.
```

The captured numerical output is correct. The **Pascal** runtime also prints
`file OUTPUT: close error` after its result. A [fresh recheck on 2026-11-29](results/dos-recheck-2026-11-29.json)
against bw-board `7edad380200f800fd42b4fee6c859d1cf908db33` reproduced the error
and found **exit code 103**. It recorded no unsupported services, so the old
explanation of a missing DOS call is not established by this run. C and
Modula-2 both exited 0 with no unsupported services. All three runs terminated
within the six-million-instruction bound; no compiler rebuild was performed.

The receipt retains actual output, binary hashes and runtime source identity.
To reproduce each result from the recorded bw-board checkout:

```sh
node scripts/run-dos.mjs /path/to/brickwright-media-lab/projects/ack/sieve.com --preset xt --variant 8086 --max 6000000
node scripts/run-dos.mjs /path/to/brickwright-media-lab/projects/ack/fact.com --preset xt --variant 8086 --max 6000000
node scripts/run-dos.mjs /path/to/brickwright-media-lab/projects/ack/sievemod.com --preset xt --variant 8086 --max 6000000
```

At the original engine revision, the first command exits 103. The
[new replay](results/2026-11-29-runtime-repair/replays/historical-repaired.json)
uses unchanged binaries on repaired engine `f9164caa`: Pascal exits 0 after
18,672 steps, C after 22,119, and Modula-2 after 179,727, all with exact output.
The original failed receipt and captured output above remain intact. The
strict probe requires exact output, clean termination and no unsupported
services, so correct numbers followed by a cleanup error remain a failure.

## The other ACK path — a compiler inside Minix

ACK is also associated with the native `cc`/`pc`/`m2` tools in historical
Minix systems. Our [`minix-1.7`](../minix-1.7) image reaches the boot monitor,
not a working userland. The separate [`minix-2.0`](../minix-2.0) package reaches
a shell on the experimental 386 machine in 16-bit protected mode. That shell
proof does not establish that the selected image includes a working compiler,
libraries, writable development space or a complete source-to-program loop.
Those checks remain in [the plan](PLAN.md). The packaged programs here use a
compiler running on a modern host.

## Licensing

ACK's compiler and runtime are **BSD-3-Clause** (`COPYING.ACK`). Keep the ACK
notices with redistributed runtime code. A compiler's license does not by
itself determine the license of a user's source program; retain each source
and dependency's own licensing information when packaging examples.

## Provenance (pinned in `fetch.sh`)

- Upstream: `github.com/davidgiven/ack`
- Fetch repository: `github.com/CrispStrobe/ack` (existing integration fork)
- Pinned commit: `7afa32a0a0f13e865fa2e8104e442689005cd627`
- Target platform: `msdos86` (i86 MS-DOS `.COM`)
- Shipped binaries (compiled by ACK from `samples/`):
  - `sieve.com`    sha256 `db1ce4885bc04a942ac503730168af5e639c584a81e1077e3fc7e21fb732ae5c` (Pascal, 4,138 B)
  - `fact.com`     sha256 `f53d2a613deb2b5da1b107c18570ae3e131c532ed76522279acbe85e0c916bf7` (C, 13,990 B)
  - `sievemod.com` sha256 `c9be50f40ce0b8076872b861852d7c4e9f99491aabc7fdd0a04122fc6f6c66b1` (Modula-2, 18,688 B)
- Runs on: `i8086` DOS layer via bw-board `scripts/run-dos.mjs`

## Reproduce

```sh
./fetch.sh     # clone ACK@pinned, build msdos86, recompile the three samples
```

Build deps: `build-essential flex bison lua5.3 lua-posix python3` (ACK
needs "Lua of any version with the lua-posix library", plus flex/yacc,
GNU make and Python 3.4+; ~1 GB in the build dir). The pre-built `.com`
files are committed so you can run the manifest **without** building ACK;
`fetch.sh` is for reproducing them from source.

## Run it

```sh
node scripts/run-dos.mjs sieve.com    --preset xt --max 6000000 --quiet   # Pascal
node scripts/run-dos.mjs fact.com     --preset xt --max 6000000 --quiet   # C
node scripts/run-dos.mjs sievemod.com --preset xt --max 6000000 --quiet   # Modula-2
```
