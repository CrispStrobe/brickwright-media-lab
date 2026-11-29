# bw-board ACK candidate: retained CI blocker

**The ordinary CI test run remains failed. Its sole counted failure is an
analog solver convergence assertion that also fails on the unchanged baseline.**
The deeper numerical cause has not been diagnosed. This dossier does not waive
the gate or propose changing the solver, test, tolerance or required checks.

## Hosted observation

- Candidate: `f9164caa06d037f5709325534861641cc3ddad7f`.
- [CI run 46235523453](https://github.com/CrispStrobe/bw-board/actions/runs/46235523453),
  [Test job 141260570700](https://github.com/CrispStrobe/bw-board/actions/runs/46235523453/job/141260570700).
- Original diagnostic artifact `15299653544`, named
  `bw-board-test-46235523453-1-f9164caa06d037f5709325534861641cc3ddad7f`:
  **1,731,286 bytes**, SHA-256
  `ee3a79881f68b621c9d3ef90e1c79861fef5c1e513c8a6df7a6e00f0f91ec464`.
  The downloaded ZIP was verified against GitHub's size/digest metadata before
  extraction. `github-metadata.json` preserves that original metadata.
- TAP totals: **10,552 tests; 10,243 pass; 1 fail; 307 skip; 1 TODO**.
  The independent TODO is not counted as the one failure.

The failing case is
`a PNP+NPN relaxation pair whose emitter node only a dark LED holds keeps running`
in `test/solver-robustness-r2.test.mjs`, declared at line 100 and failing its
assertion at line 111. At simulated **718 ms** it expects no failure but receives
`{code: 'transient-solve-not-converged', stage: 'be', timeSec: 0.717999999999999}`.
`hosted-excerpt.txt` retains the exact failed subtest, complete TAP totals and
actual full-suite command. It also retains all eight newly added ACK/DOS result
pairs, which passed in the same hosted run, including the original Pascal guest.

## Baseline comparison

The focused failure was replayed on separate clean worktrees:

| Role | Revision | Exit | Observation |
| --- | --- | --- | --- |
| Original engine | `7edad380200f800fd42b4fee6c859d1cf908db33` | 1 | Same BE convergence failure at 718 ms |
| Published ACK candidate | `f9164caa06d037f5709325534861641cc3ddad7f` | 1 | Same BE convergence failure at 718 ms |

Exact focused command, run from each checkout:

```sh
node --test --test-name-pattern='a PNP\+NPN relaxation pair' test/solver-robustness-r2.test.mjs
```

`baseline-solver-replay.log` and `candidate-solver-replay.log` are unmodified
captured combined stdout/stderr. `failure-comparison.json` records full
revisions, clean source states, commands, exit codes and log digests. The local
Node runtime was **v24.22.3**; hosted CI used **v22.23.5**. These environments
are recorded separately, not presented as identical.

Relevant solver, board, registry, device and test bytes match in both checkouts
and match their committed Git objects; their SHA-256 values are included in
`failure-comparison.json`. This selected list is not claimed to be a full import
closure. Independently, the complete diff under `src/` contains only
`src/i8086-dos.js`; this ACK lane changes no analog solver or analog test bytes.
The identical baseline failure establishes that the observed failure predates
the DOS repair. It does not establish the deeper solver cause or excuse a red CI.

## Retention

The compact dossier intentionally excludes the 10.6 MB complete log. Its exact
size/hash and the original GitHub archive digest remain recorded. The untouched
source artifact is identified by its artifact ID, digest and run metadata;
the retained excerpts cover the actual failure, totals and ACK/DOS outcomes.
No source, test, fixture, tolerance, CI policy or PR head was changed to prepare
this diagnosis. No unchanged hosted job was rerun.
