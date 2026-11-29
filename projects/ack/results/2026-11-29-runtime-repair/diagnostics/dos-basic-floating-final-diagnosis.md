# DOS BASIC floating FOR: bounded diagnostic

## Finding

The final candidate and retained compiler artifacts both remain in the first
double-precision FOR loop in `test37.bas`. This occurs before the first integer
FOR statement, so these runs never exercise the new integer-loop lowering.
The executed addition routine uses 8087 instructions. On the recorded bw-board
8086 machine, those instructions consume their operands without performing
floating-point arithmetic. The trace directly observes an attempted addition
of `0.5` leaving the loop variable at `1.5`.

The two candidate DOS floating qualification failures remain failures. The
retained runs below use an explicit DATA-sidecar diagnostic control; they do
not establish standalone acceptance for retained compiler output. No compiler,
runtime, guest binary, pin, expectation or qualification gate was changed.

## Recorded identities

| Component | Exact revision or source identity |
| --- | --- |
| bw-board engine | `f9164caa06d037f5709325534861641cc3ddad7f`, clean `src`, 8086 variant |
| Candidate compiler | `3c843306b4645dad1a56c3616bcba8689bc03169` |
| Retained compiler | `7afa32a0a0f13e865fa2e8104e442689005cd627` |
| Inputs for both compiler builds | `3c843306b4645dad1a56c3616bcba8689bc03169` |
| Source fixture | `lang/basic/test/test37.bas`, 756 bytes |
| Source SHA-256 | `0148829065de2318fdf12a99da01b1877154710d4ed4d67aa8552db6b1ee45da` |

The observer checks the exact engine revision and source cleanliness, all four
artifact hashes and sizes, the compile manifests, source identity, BASIC line
marker locations, and the 16-byte floating-addition routine before execution.
The raw receipt records the manifest hashes and complete compilation commands.

| Final artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| Candidate, unoptimized | 22152 | `5ee10bd3a121479b251609d322bf831c02d6276a542b6758ad955358b643893c` |
| Candidate, optimized | 22152 | `5ee10bd3a121479b251609d322bf831c02d6276a542b6758ad955358b643893c` |
| Retained, unoptimized | 22120 | `e4081093210340f2e55d1d72e2db74ca3d96a6e4094d696bc87016789807d8ce` |
| Retained, optimized | 22120 | `0a6f221367f01d404077364857eba30aafc91ae6ea956a3b26b257199890e626` |

## Executed observations

Each run has a 100,000-step bound. The observer delegates each step to the
original engine exactly once and only reads guest registers and memory. It
records executed instructions with positive cycle counts, bounded memory
samples, hot instruction addresses and DOS calls.

| Build | Mounted file | Loop-body executions | Executed ESC instructions | Executed BASIC lines | Result |
| --- | --- | ---: | ---: | --- | --- |
| Candidate, unoptimized | None | 319 | 8001 | 20, 30, 40 | Budget exhausted; no stdout |
| Candidate, optimized | None | 319 | 8001 | 20, 30, 40 | Budget exhausted; no stdout |
| Retained, unoptimized | Empty `test37.bas.d` | 317 | 7956 | 20, 30, 40 | Budget exhausted; no stdout |
| Retained, optimized | Empty `test37.bas.d` | 317 | 7956 | 20, 30, 40 | Budget exhausted; no stdout |

Every run reports `terminated: false` and `exhausted: true`. The engine's
`exitCode: 0` field is its initial value while the guest is still running; it
does not represent successful termination. `unsupported: []` records no
unsupported DOS/BIOS service. That list does not report unimplemented
coprocessor arithmetic.

The source starts the relevant loop at BASIC line 30:

```basic
30 FOR D# = 1.5 TO 3.5 STEP 0.5
40 S% = S% + 1
50 NEXT D#
```

At each sampled entry to line 40, `D#` is still `1.5`, with exact bytes
`000000000000f83f`. `S%` advances on each iteration. The final sampled body entry
has `S% = 318` in both candidate runs and `S% = 316` in both retained runs.
A correctly advancing loop would execute this body five times.

No run reaches line 60, which follows this floating loop. No run reaches line
160, the fixture's first integer FOR statement. The candidate body is at
`0800:0314`, while the first integer FOR line marker is at `0800:0543`. The
corresponding retained addresses are `0800:0328` and `0800:0557`. All four
receipts record zero executions of that integer FOR marker.

### Actual floating addition and unchanged destination

The complete executed `.adf8` sequence has these bytes in all four artifacts:

```text
89e3 9b dd4702 9b dc470a 9b dd5f0a 9b c3
```

The sequence begins at candidate `0800:3b5c` and retained `0800:3b40`. The
first invocation is preserved instruction by instruction in the receipt.
The three ESC instructions correspond to the inspected ACK runtime source:

| Candidate address | Retained address | Bytes | ACK runtime instruction |
| --- | --- | --- | --- |
| `0800:3b5f` | `0800:3b43` | `dd4702` | `fldd 2(bx)` |
| `0800:3b63` | `0800:3b47` | `dc470a` | `faddd 10(bx)` |
| `0800:3b67` | `0800:3b4b` | `dd5f0a` | `fstpd 10(bx)` |

For each of eight sampled executions of the store instruction in every run:

- The destination at `DS:(BX+10)` contains `1.5`, bytes `000000000000f83f`.
- The other operand at `DS:(BX+2)` contains `0.5`, bytes `000000000000e03f`.
- The engine executes the store instruction and reports 11 cycles.
- The destination afterwards still contains the exact original `1.5` bytes.

The subsequent integer instructions copy that unchanged value back to `D#`.
The body and increment repeat within the observed instruction bound.

The raw receipt also retains the highest-frequency instruction addresses. In
the candidate runs, `0800:3fb9` and neighboring load-helper instructions each
execute 3206 times. In the retained runs the corresponding helper starts at
`0800:3f9d`, with 3187 executions. These are repeated helper calls inside the
observed floating loop, not evidence of progress into later BASIC statements.

## Immutable source chain

1. The candidate frontend's
   [forstep implementation](https://github.com/CrispStrobe/ack/blob/3c843306b4645dad1a56c3616bcba8689bc03169/lang/basic/src/gencode.c#L503-L539)
   emits `C_adf(BEMFLTSIZE)` for a floating loop variable. Its new
   `forinttest` path is selected only for `INTTYPE`.
2. The
   [msdos86 build](https://github.com/CrispStrobe/ack/blob/3c843306b4645dad1a56c3616bcba8689bc03169/plat/msdos86/build.py#L9-L11)
   selects the i86 architecture. The
   [i86 runtime build](https://github.com/CrispStrobe/ack/blob/3c843306b4645dad1a56c3616bcba8689bc03169/mach/i86/libem/build.py#L29)
   includes `fp8087.s`.
3. The exact `.adf8` source is present in both the
   [candidate runtime](https://github.com/CrispStrobe/ack/blob/3c843306b4645dad1a56c3616bcba8689bc03169/mach/i86/libem/fp8087.s#L30-L39)
   and the
   [retained runtime](https://github.com/CrispStrobe/ack/blob/7afa32a0a0f13e865fa2e8104e442689005cd627/mach/i86/libem/fp8087.s#L30-L39).
   The entire `fp8087.s` file is byte-identical at both revisions, SHA-256
   `17a1cbe4cef305885de1cc38f805245490e1f4c16e692f524035386662b65fc6`.
4. The recorded engine's
   [WAIT implementation](https://github.com/CrispStrobe/bw-board/blob/f9164caa06d037f5709325534861641cc3ddad7f/src/i8086.js#L1773)
   returns four cycles. Its
   [ESC implementation](https://github.com/CrispStrobe/bw-board/blob/f9164caa06d037f5709325534861641cc3ddad7f/src/i8086.js#L1837-L1851)
   decodes the ModR/M operand, reads a memory word if appropriate, and returns
   cycles without performing floating-point arithmetic. This is the path
   executed by the observed 8086 variant.

The source-chain JSON preserves those exact source-file hashes and numbered
excerpts retrieved with `git show REVISION:PATH`. It also records the raw
execution-receipt hash.

## Scope of the retained control

The retained runtime is given an empty virtual `test37.bas.d` file. Each trace
records its actual `INT 21h AX=3d00h` open of that name, success with handle 5,
and clear carry. The final candidate makes no file-open call. The retained
control allows comparison of the original floating loop after startup; it does
not turn the retained output into a standalone passing profile.

This diagnosis establishes an existing engine capability limit for the
recorded floating fixture and locates the failure before the new integer FOR
path. It does not validate the fixture's later single-precision loop or its
floating-to-integer coercion cases: those statements are not reached. The
separate passing integer-only tests retain their own execution evidence.

## Reproduction

Use a clean bw-board checkout at the exact engine revision above, the final
extracted BASIC FOR artifacts for both compiler builds, and `test37.bas` from
the final ACK input revision. No compiler build is needed. Run from the
`2026-11-29-runtime-repair` result directory:

```sh
node diagnostics/diagnose-dos-basic-floating-final.mjs \
  --bw-board /path/to/bw-board \
  --candidate ./fork-head/basic-for \
  --retained ./consumer-pin/basic-for \
  --source /path/to/ack/lang/basic/test/test37.bas \
  --output ./dos-basic-floating-reproduction.json
```

The script reports four `REPRODUCED` observations and exits zero when this
specific failure is reproduced. That exit status describes the diagnostic
verification, not guest qualification. The output filename must be new; raw
receipts are written without overwriting existing files. Timestamps differ
between reproductions.

## Preserved diagnostic files

| File | SHA-256 |
| --- | --- |
| `diagnose-dos-basic-floating-final.mjs` | `130b61af8b42767ef98dc54fe50c68e7e4cfea6f71de5fc180b7d34411c2d159` |
| `dos-basic-floating-final-trace.json` | `cfec611578192c6f301e474bab221caa81780982abad9bcced7d482f71ca4461` |
| `dos-basic-floating-final-source-chain.json` | `8e30e1fed0aa875c5f3a3ce0ff7f628ced40534357bdfc61593a217260f253e6` |

The original broader qualification receipts remain separate and unchanged.
