# ACK runtime repairs — preserved qualification, 2026-11-29

**The repaired compiler candidate and repaired DOS engine pass all eight
original integer smoke cells. The separate, broader BASIC FOR suite still
fails its two DOS floating-loop probes.** The original failed matrices remain
unchanged in [`../2026-11-29-matrix`](../2026-11-29-matrix/README.md).

This directory records the before/after experiment, original GitHub artifact
archives, compile manifests, unmodified guest binaries and actual execution
receipts. Compilation, integer-smoke acceptance, broader language behavior,
consumer pin adoption and endpoint deployment are distinct results.
The [machine-readable index](index.json) records every payload's size and
SHA-256 digest and links each compile/run receipt to its source identities.

## Source identities and changes

| Input | Exact identity |
| --- | --- |
| Repaired compiler candidate | [`CrispStrobe/ack@3c843306b4645dad1a56c3616bcba8689bc03169`](https://github.com/CrispStrobe/ack/tree/3c843306b4645dad1a56c3616bcba8689bc03169) |
| Repaired DOS engine / unchanged Z80 engine | [`bw-board@f9164caa06d037f5709325534861641cc3ddad7f`](https://github.com/CrispStrobe/bw-board/tree/f9164caa06d037f5709325534861641cc3ddad7f) |
| Original engine control | [`bw-board@7edad380200f800fd42b4fee6c859d1cf908db33`](https://github.com/CrispStrobe/bw-board/tree/7edad380200f800fd42b4fee6c859d1cf908db33) |
| CP/M service source | [`brickwright@466cac44c91d056f80bb9b310f5cf19c8b20813e`](https://github.com/CrispStrobe/brickwright/blob/466cac44c91d056f80bb9b310f5cf19c8b20813e/overlay/scratch-gui/src/lib/bw-debug/cpm-z80.js) |
| Public receipt consumers | [`media-lab@f522a8592a71695e50b4a1da26da2f0d4ceeb777`](https://github.com/CrispStrobe/brickwright-media-lab/tree/f522a8592a71695e50b4a1da26da2f0d4ceeb777/projects/ack) |
| Original fixture/helper checkout for preserved matrices | [`ack@4c4250cf8b02f724d8565f2fd86846278af1e777`](https://github.com/CrispStrobe/ack/tree/4c4250cf8b02f724d8565f2fd86846278af1e777/examples/brickwright) |
| Fresh fixture/helper checkout | Same exact `3c843306` source as the repaired candidate |

The DOS repair gives standard handles explicit lifetimes and shares open
descriptions across duplicates. The same original 3,858-byte Pascal artifact
now closes stdout successfully and exits 0 after 2,979 steps; it previously
reported an OUTPUT close error and exited 103 after 5,457 steps. Its SHA-256
remains `3e695ac41792bc0d34f32312e537788a4161667dff6696ff85efb9ff8412c4b4`.
The engine's 40 focused tests include eight regressions that all failed on the
unchanged source before the repair. See [bw-board PR #792](https://github.com/CrispStrobe/bw-board/pull/792)
and the separately merged [ownership claim #793](https://github.com/CrispStrobe/bw-board/pull/793).

The engine's [thorough corpus/vector checks](https://github.com/CrispStrobe/bw-board/actions/runs/46235630219)
and [Harris qualification](https://github.com/CrispStrobe/bw-board/actions/runs/46235630192)
passed. The [ordinary full test run](https://github.com/CrispStrobe/bw-board/actions/runs/46235523453)
remains **failed**: an analog relaxation-oscillator case reports nonconvergence
at simulated 718 ms. The same focused case fails on clean baseline `7edad380`
and repaired candidate `f9164caa`; solver and test source bytes are unchanged.
The [retained baseline comparison](diagnostics/engine-ci/README.md) records
the actual failure and keeps this CI gate separate from the passing ACK/DOS
proofs. No test tolerance or CI expectation is changed, and the engine PR
remains unmerged.

The compiler repair emits integer FOR entry/boundary comparisons in integer
arithmetic, selecting comparison direction from the saved step sign. It avoids
the double operations that trapped on CP/M. Floating lowering, expression
coercion and evaluation order, zero-step behavior, skipped-loop variable
behavior and integer increment remain unchanged. The original four smoke
fixture sources are unchanged. See [ACK PR #1](https://github.com/CrispStrobe/ack/pull/1).

## Original smoke matrix: distinguish each intervention

Every smoke cell requires exactly `ACK smoke ok`, clean exit 0, bounded
termination, no unsupported services and no output truncation. DOS uses strict
XT/8086; CP/M uses the 8080 ABI on the Z80 machine. The unchanged eight-cell
qualifier retains its original hash and acceptance conditions.

| Compiler / artifact set | Original engine | Repaired engine |
| --- | --- | --- |
| Preserved retained compiler `7afa32a0` | **5/8**, reproduced | **6/8**; Pascal repaired, both BASIC cells still fail |
| Preserved earlier candidate `4c4250cf` | **6/8**, reproduced | **7/8**; only CP/M BASIC still fails |
| Fresh repaired candidate `3c843306` | **7/8**; only DOS Pascal still exits 103 | **8/8**, exact output and exit 0 in every cell |

A [fresh retained-compiler build](consumer-pin/smoke/manifest.json), using the
same final fixture/helper checkout as the candidate, independently reproduces
**6/8** on the repaired engine. Its [raw receipt](consumer-pin/smoke/run-manifest.json)
retains the DOS BASIC exit-255 and CP/M BASIC `TRAP!` failures. No missing
dependency is silently mounted by either smoke run.

The [replay receipts](replays/) retain both original matrices before and after
the engine repair. [`final-candidate-old-engine.json`](replays/final-candidate-old-engine.json)
separates the compiler repair from the engine repair: CP/M BASIC passes with
the new compiler even on the original engine, while DOS Pascal still fails.
The [final candidate receipt](fork-head/smoke/run-manifest.json) passes all eight
cells with both repairs. These receipts have no provenance qualification
failures; the remaining failed receipts are actual guest outcomes.

| Final candidate on repaired engine | DOS86 steps | CP/M steps | Outcome |
| --- | ---: | ---: | --- |
| ANSI C | 2,099 | 16,799 | Both pass |
| Pascal | 2,979 | 24,217 | Both pass |
| ACK BASIC | 2,827 | 20,667 | Both pass |
| Modula-2 | 3,638 | 48,113 | Both pass |

An 8/8 smoke result does not establish arbitrary language conformance,
floating-point correctness, file I/O, browser behavior, hardware support or a
deployed service. The application still retains its old compiler pin.

## Broader BASIC FOR suite: keep failures and controls separate

The new compiler suite builds three fixtures on each platform with and without
`-O`: twelve compiled programs per compiler. Its independent receipt consumer
validates the exact input inventory, command profile, artifact hashes and guest
behavior. It does not weaken the original smoke oracle.

The [final candidate's broader receipt](fork-head/basic-for/run-manifest.json)
contains:

| Category | Cells | Actual observation |
| --- | ---: | --- |
| Integer FOR regressions | **4 pass** | DOS and CP/M, with and without optimization, print exactly `ACK integer FOR ok` and exit 0 |
| Integer-overflow limitation controls | **4 observed** | Both platforms/modes print exactly `ACK integer FOR overflow wraps` and exit 0 |
| CP/M floating controls | **2 expected unsupported** | Exact `TRAP!` output; not floating-point support |
| DOS floating/coercion probes | **2 fail** | Empty output, no termination, 8,000,000-step budget exhausted |

The broader receipt therefore remains **`passed: false`**, and its command exits
1. It has no provenance failures. An expected limitation or unsupported control
is not counted as a successful supported language profile.

The [fresh retained comparison](consumer-pin/basic-for/run-manifest.json)
records **zero regression passes, ten failed cells and two expected CP/M
floating controls**. All six DOS programs exit 255 at startup, and the four
CP/M integer/overflow programs print `TRAP!`. Those observations remain failed;
the diagnostic sidecar experiment below is separate from these receipts.

[`test36.bas`](https://github.com/CrispStrobe/ack/blob/3c843306b4645dad1a56c3616bcba8689bc03169/lang/basic/test/test36.bas)
covers ascending, descending, nonunit and zero steps; initial skip checks;
signed endpoints and an INT_MIN step; nested counters; saved limits and steps;
and expressions reading the old loop variable. It checks post-loop values and
uses bounded escapes for zero-step cases. Its DOS runs take 4,747 steps; CP/M
takes 28,315 without optimization and 27,681 with optimization.

The separate overflow diagnostic demonstrates existing 16-bit wrap behavior;
the integer increment was not changed to add a language-level overflow trap.
[`test37.bas`](https://github.com/CrispStrobe/ack/blob/3c843306b4645dad1a56c3616bcba8689bc03169/lang/basic/test/test37.bas)
probes floating loops and fractional-to-integer coercions. Its DOS failure is
retained rather than converted to a pass or hidden behind a successful integer
marker. CP/M floating point remains explicitly unsupported.

The [bounded DOS floating trace](diagnostics/dos-basic-floating-final-diagnosis.md)
locates both candidate failures in the first double-precision loop. Its
`1.5 + 0.5` operation leaves exactly `1.5` in memory because the selected 8086
engine consumes 8087 ESC instructions without executing floating arithmetic.
The retained compiler reproduces the same behavior when its DATA sidecar is
explicitly mounted as a diagnostic control. All four 100,000-step traces
execute BASIC lines 20, 30 and 40 only; none reaches the changed integer-loop
path at line 160. This establishes the observed coprocessor dependency, but
does not validate the fixture's later single-precision or coercion statements.
The ordinary eight-million-step candidate receipts remain failed.

## Historical packaged programs

The [fresh historical-artifact receipt](replays/historical-repaired.json)
replays the unchanged `sieve.com`, `fact.com` and `sievemod.com` with exact
console-output checks. All three now exit 0 on the repaired engine:

| Program | Language | Steps |
| --- | --- | ---: |
| `sieve.com` | Pascal | 18,672 |
| `fact.com` | C | 22,119 |
| `sievemod.com` | Modula-2 | 179,727 |

All terminate within six million steps, with no unsupported services or
truncation. Their source and binary files, offered manifest and old failed
receipt are unchanged. This is a new receipt, not a rewrite of the old evidence.

## Retained DOS BASIC diagnosis

The [bounded diagnostic](diagnostics/README.md) identifies the remaining
retained DOS BASIC startup failure. Its original executable requests
`smoke.bas.d`; absent that file, DOS returns file-not-found and BASIC exits 255.
An explicitly mounted empty sidecar makes the same unchanged bytes execute
successfully. The earlier candidate performs no open, consistent with the
existing ACK change that embeds DATA in the executable.

That mounted-file observation is a dependency control. The ordinary retained
standalone run remains failed; no hidden sidecar is added to the smoke runner,
service or offered media.

## Hosted builds and preserved failed attempt

The corrected [automatic push build 46235859343](https://github.com/CrispStrobe/ack/actions/runs/46235859343)
uses exact source `3c843306b4645dad1a56c3616bcba8689bc03169` and completed
successfully. Both the candidate and retained compiler jobs compiled all
eight smoke profiles and all twelve broader programs: **40 successful
compilations in total**. Each suite
directory preserves its original `github-artifact.zip`, raw `manifest.json`,
extracted COM bytes and GitHub artifact metadata. Portable local paths in
`github-metadata.json` are indexing aids; the original archives and compile
receipts are not edited. Archive digests are checked against GitHub and every
extracted program against its compile receipt.

The [first attempt](first-attempt/) is also retained. A colon in an overflow
fixture's REM comment acted as a BASIC statement separator, so all four
overflow compilations failed. The other eight broader-suite programs compiled.
The correction changed only that comment. Both the first failed retained
artifact and the first candidate artifacts, including actual guest results,
are preserved with their original source identities. No failed attempt is
represented as successful or silently overwritten.

## Reproduce

Use clean source checkouts at the revisions above. From this repository:

```sh
node projects/ack/qualify.mjs \
  --manifest projects/ack/results/2026-11-29-runtime-repair/fork-head/smoke/manifest.json \
  --ack-source /path/to/ack-at-3c843306 \
  --bw-board /path/to/bw-board-at-f9164caa \
  --brickwright /path/to/brickwright-at-466cac44 \
  --output /path/to/new-candidate-smoke-run.json

node projects/ack/qualify-basic-for.mjs \
  --manifest projects/ack/results/2026-11-29-runtime-repair/fork-head/basic-for/manifest.json \
  --ack-source /path/to/ack-at-3c843306 \
  --bw-board /path/to/bw-board-at-f9164caa \
  --brickwright /path/to/brickwright-at-466cac44 \
  --output /path/to/new-candidate-basic-for-run.json

node --test projects/ack/qualify.test.mjs projects/ack/qualify-basic-for.test.mjs
```

The candidate smoke command exits **0**. The broader command exits **1** for
the recorded DOS floating failures. Seven receipt-consumer controls pass,
including rejection of incomplete or altered matrices, artifact/source
mismatch, incorrect optimization/ABI metadata, false control promotion and
output-only false passes. The existing media CI now invokes both focused
receipt-consumer suites.

Use the original fixture checkout `4c4250cf` when replaying the historical
matrix manifests. The compiler revision and fixture/helper revision are
separate fields and must not be substituted for one another. Use fresh output
paths and keep the retained receipts intact.

Redistributed ACK runtime notices remain in [`../../COPYING.ACK`](../../COPYING.ACK).
No compiler or engine pin, offered media manifest, editor verification flag,
production endpoint, or release is changed by retaining this evidence. Review,
landing, exact consumer adoption, wider language/I/O qualification and the real
service/client path remain their own gates.
