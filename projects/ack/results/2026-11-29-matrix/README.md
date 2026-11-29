# ACK DOS and CP/M matrix — 2026-11-29 evidence

**Both compilers compiled all eight fixtures. The retained compiler passed
5 of 8 strict guest runs; the candidate passed 6 of 8. Both overall runtime
receipts are failures.** These files preserve the successful and failed cells
together. They do not change the offered media manifest, replace the historical
samples, upgrade a consumer compiler pin, or establish service deployment.

The fixtures check an integer loop summing 1 through 10, then print exactly
`ACK smoke ok`. Passing this program is a narrow integer console observation,
not full language, floating-point, file-I/O, booted OS or hardware qualification.
The guest execution uses a strict XT/8086 DOS service layer and an 8080 CP/M ABI
implemented on the Z80 machine.

## Results

| Target / language | Retained compiler `7afa32a` | Candidate compiler `4c4250c` |
| --- | --- | --- |
| DOS86 / ANSI C | Pass; exit 0; 2,099 steps | Pass; exit 0; 2,099 steps |
| DOS86 / Pascal | **Fail**; result followed by `OUTPUT` close error; exit 103 | **Fail**; same error; exit 103 |
| DOS86 / ACK BASIC | **Fail**; `LINE 0:ERROR 28: File not found`; exit 255 | **Pass**; exact result; exit 0; 4,795 steps |
| DOS86 / Modula-2 | Pass; exit 0; 3,689 steps | Pass; exit 0; 3,689 steps |
| CP/M / ANSI C | Pass; exit 0; 16,718 steps | Pass; exit 0; 16,799 steps |
| CP/M / Pascal | Pass; exit 0; 24,217 steps | Pass; exit 0; 24,217 steps |
| CP/M / ACK BASIC | **Fail**; `TRAP!` despite exit 0 | **Fail**; `TRAP!` despite exit 0 |
| CP/M / Modula-2 | Pass; exit 0; 48,113 steps | Pass; exit 0; 48,113 steps |

All 16 runs terminate within the 8,000,000-instruction bound, with no reported
unsupported services or truncated output. Both receipts have
`qualificationFailures: []`: the observed failures are guest results, not
missing source identity. Both correctly retain `executionPassed: false` and
`passed: false`. The qualifier command exits **1** for each matrix.

The Pascal diagnostic retains its original compiled source pathname and line
number in the raw receipts. Do not remove that line or accept the first correct
output marker as sufficient. Likewise, CP/M BASIC's exit code 0 is not a pass
when the actual output is `TRAP!`. The cause of that trap has not been diagnosed
here; ACK's documented CP/M floating-point limitation is a boundary, not an
established explanation of this particular failure.

The candidate's DOS BASIC improvement is real for this fixture. It does not
identify which upstream change caused it or justify upgrading the retained
compiler without the remaining review and qualification gates.

## What is preserved

- [`consumer-pin/manifest.json`](consumer-pin/manifest.json): original compile
  receipt for `7afa32a0a0f13e865fa2e8104e442689005cd627`.
- [`consumer-pin/run-manifest.json`](consumer-pin/run-manifest.json): fresh
  strict runtime receipt, including all three failed cells.
- [`fork-head/manifest.json`](fork-head/manifest.json): original compile receipt
  for candidate `4c4250cf8b02f724d8565f2fd86846278af1e777`.
- [`fork-head/run-manifest.json`](fork-head/run-manifest.json): fresh strict
  runtime receipt, including both failed cells.
- Eight exact `.COM` binaries under each compiler directory, separated into
  `msdos86/` and `cpm/`. Their sizes and SHA-256 values are in both receipts.
- The original downloaded GitHub artifact ZIP in each compiler directory. Its
  archive digest was checked against GitHub before extraction; every extracted
  binary was checked against the compile receipt.
- [`index.json`](index.json): workflow/artifact provenance, harness and source
  identities, runtime revisions, results and hashes of every preserved payload.

The original compile receipts and archive bytes are unmodified. Compile
receipts contain the complete staged-toolchain digest verified in CI (134
files), actual compiler source identity and a separate fixture/helper inventory.
This directory retains the output binaries and receipts, not a copy of the
entire native compiler staging tree.

## Exact source identities

The **compiler revision** and **fixture/helper revision** are separate inputs.
Both matrices use the same fixtures and smoke helper from
[`CrispStrobe/ack@4c4250cf8b02f724d8565f2fd86846278af1e777`](https://github.com/CrispStrobe/ack/tree/4c4250cf8b02f724d8565f2fd86846278af1e777):

| Input | Immutable source |
| --- | --- |
| ANSI C fixture | [`examples/brickwright/smoke.c`](https://github.com/CrispStrobe/ack/blob/4c4250cf8b02f724d8565f2fd86846278af1e777/examples/brickwright/smoke.c) |
| Pascal fixture | [`examples/brickwright/smoke.p`](https://github.com/CrispStrobe/ack/blob/4c4250cf8b02f724d8565f2fd86846278af1e777/examples/brickwright/smoke.p) |
| ACK BASIC fixture | [`examples/brickwright/smoke.bas`](https://github.com/CrispStrobe/ack/blob/4c4250cf8b02f724d8565f2fd86846278af1e777/examples/brickwright/smoke.bas) |
| Modula-2 fixture | [`examples/brickwright/smoke.mod`](https://github.com/CrispStrobe/ack/blob/4c4250cf8b02f724d8565f2fd86846278af1e777/examples/brickwright/smoke.mod) |
| Build helper | [`scripts/build-brickwright.py`](https://github.com/CrispStrobe/ack/blob/4c4250cf8b02f724d8565f2fd86846278af1e777/scripts/build-brickwright.py) |
| Compile helper | [`scripts/brickwright-smoke.py`](https://github.com/CrispStrobe/ack/blob/4c4250cf8b02f724d8565f2fd86846278af1e777/scripts/brickwright-smoke.py) |
| Provenance helper | [`scripts/brickwright_provenance.py`](https://github.com/CrispStrobe/ack/blob/4c4250cf8b02f724d8565f2fd86846278af1e777/scripts/brickwright_provenance.py) |
| Retained compiler | [`7afa32a0a0f13e865fa2e8104e442689005cd627`](https://github.com/CrispStrobe/ack/tree/7afa32a0a0f13e865fa2e8104e442689005cd627) |
| Candidate compiler | [`4c4250cf8b02f724d8565f2fd86846278af1e777`](https://github.com/CrispStrobe/ack/tree/4c4250cf8b02f724d8565f2fd86846278af1e777) |

The unchanged runtime qualifier is
[`projects/ack/qualify.mjs` at public media-lab commit `5964bb9da7ea2ed2b58a2ceee5233b51654d2970`](https://github.com/CrispStrobe/brickwright-media-lab/blob/5964bb9da7ea2ed2b58a2ceee5233b51654d2970/projects/ack/qualify.mjs),
SHA-256 `fadc8f4d79c0c976ff6e2fbe7298b8b62d06a3fd5cd8a55b75e2530d17313be2`.
Its exact-output, zero-exit, termination, budget, unsupported-service and
provenance checks were not changed for these runs.

Runtime source:

- [`bw-board@7edad380200f800fd42b4fee6c859d1cf908db33`](https://github.com/CrispStrobe/bw-board/tree/7edad380200f800fd42b4fee6c859d1cf908db33),
  clean checkout and clean executable source.
- [`brickwright@5890b43a1f6be35bc40bc07ff65c8279bed70db2`](https://github.com/CrispStrobe/brickwright/tree/5890b43a1f6be35bc40bc07ff65c8279bed70db2),
  with the exact
  [`cpm-z80.js`](https://github.com/CrispStrobe/brickwright/blob/5890b43a1f6be35bc40bc07ff65c8279bed70db2/overlay/scratch-gui/src/lib/bw-debug/cpm-z80.js)
  executable source clean. The receipt truthfully records `dirty: true` for
  unrelated ongoing repository work and `sourceDirty: false` for the runtime.

## Hosted compilation provenance

Both jobs succeeded in
[ACK workflow run `46232485163`](https://github.com/CrispStrobe/ack/actions/runs/46232485163),
triggered by a push of `4c4250cf8b02f724d8565f2fd86846278af1e777`.
The exact [workflow definition](https://github.com/CrispStrobe/ack/blob/4c4250cf8b02f724d8565f2fd86846278af1e777/.github/workflows/brickwright-smoke.yml)
builds and keeps the two compiler identities separate. These are CI-generated
guest binaries, not hand-encoded probes or simulated compiler-test output.

| Compiler | GitHub artifact | Original archive SHA-256 |
| --- | --- | --- |
| Retained pin | [`15298157885`](https://github.com/CrispStrobe/ack/actions/runs/46232485163/artifacts/15298157885) | `05630cb897f312bb8a7ecb36cefed8aed6277c60bfa21bf3fc49eaa75b29261f` |
| Candidate | [`15298134083`](https://github.com/CrispStrobe/ack/actions/runs/46232485163/artifacts/15298134083) | `a3502c4334a537704fd3a11dadbd24c121a8d82066c91318e682c2d2dd25416f` |

The hosted artifacts originally expire on 2027-02-27. Their exact archives,
extracted binaries and compile receipts are retained here so the evidence does
not depend on that retention window. No consumer pin is promoted by retaining
the candidate output.

## Reproduce the strict execution

Use separate checkouts at the source revisions above. From this repository,
run each preserved manifest with explicit runtime and fixture checkouts:

```sh
node projects/ack/qualify.mjs \
  --manifest projects/ack/results/2026-11-29-matrix/consumer-pin/manifest.json \
  --ack-source /path/to/ack-at-4c4250 \
  --bw-board /path/to/bw-board-at-7edad380 \
  --brickwright /path/to/brickwright-at-5890b43 \
  --output /path/to/new-consumer-pin-run.json

node projects/ack/qualify.mjs \
  --manifest projects/ack/results/2026-11-29-matrix/fork-head/manifest.json \
  --ack-source /path/to/ack-at-4c4250 \
  --bw-board /path/to/bw-board-at-7edad380 \
  --brickwright /path/to/brickwright-at-5890b43 \
  --output /path/to/new-fork-head-run.json
```

**Both commands are expected to exit 1** with the recorded runtime sources.
Write new receipts separately and compare the actual cell output and failure
reasons; do not overwrite this historical evidence to manufacture a pass.
Rebuilding the guest binaries is a separate step using the exact fork helpers,
compiler commits and recorded commands above.

## Notices and next steps

Redistributed ACK runtime notices are retained in
[`COPYING.ACK`](../../COPYING.ACK). The exact fixture source tree also retains
its [`Copyright`](https://github.com/CrispStrobe/ack/blob/4c4250cf8b02f724d8565f2fd86846278af1e777/Copyright)
notice. Preserve those notices when redistributing these binaries; do not infer
the license of arbitrary user-written source from the compiler's license.

The next focused work is to diagnose Pascal DOS cleanup, identify the candidate
change behind the DOS BASIC improvement, and trace the CP/M BASIC trap. Keep
those failures visible, qualify additional language/numeric/I/O behavior
separately, and exercise the real service/client path before offering a route.
