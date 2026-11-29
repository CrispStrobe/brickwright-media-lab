# Retained DOS BASIC startup dependency

The separate [DOS floating-loop diagnosis](dos-basic-floating-final-diagnosis.md)
uses the final artifacts to trace the missing coprocessor operation. Both
diagnostics retain explicit controls and leave standalone qualification intact.

The retained ACK DOS BASIC binary unconditionally opens `smoke.bas.d` at
startup, although the recorded source contains no DATA statements. Its
standalone `File not found` / exit 255 is a missing runtime input. It is
independent of the repaired DOS handle-lifetime defect.

The [raw trace](dos-basic-data-trace.json) and
[bounded observer](diagnose-dos-basic-data.mjs) use the unchanged original
matrix binaries and clean bw-board
[`f9164caa06d037f5709325534861641cc3ddad7f`](https://github.com/CrispStrobe/bw-board/commit/f9164caa06d037f5709325534861641cc3ddad7f).
The observer reads registers and guest memory and calls the original DOS
service. It supplies no fabricated syscall response.

| Original binary | Mounted files | Observed open | Exit / steps |
| --- | --- | --- | --- |
| Retained `7afa32a0` | None | `AX=3D00h`, `smoke.bas.d`; carry set, error 2 | **255** / 6,047 |
| Same retained bytes | Only empty `smoke.bas.d` | Same request; carry clear, handle 5 | **0** / 5,417 |
| Earlier candidate `4c4250cf` | None | No open request | **0** / 4,795 |
| Same candidate bytes | Only empty `smoke.bas.d` | No open request | **0** / 4,795 |

The first run prints exactly `LINE 0:ERROR 28: File not found\r\n`. The other
three print exactly `ACK smoke ok\r\n`. Every run terminates within 100,000
steps, with no unsupported-service report or truncated output. The script
requires those exact outputs, open/exit calls and results, checks both artifact
hashes, and limits each trace to 32 calls.

**The retained standalone qualification remains failed.** The mounted-file
runs are explicitly named dependency controls. The receipt uses
`diagnosticPassed: true` for the four expected observations and
`standaloneQualificationChanged: false`; it is not a replacement smoke receipt.

## Source chain and existing correction

At retained compiler
[`7afa32a0a0f13e865fa2e8104e442689005cd627`](https://github.com/CrispStrobe/ack/tree/7afa32a0a0f13e865fa2e8104e442689005cd627):

- [`initialize.c`](https://github.com/CrispStrobe/ack/blob/7afa32a0a0f13e865fa2e8104e442689005cd627/lang/basic/src/initialize.c)
  derives the DATA filename from the source basename and appends `.d`.
- [`gencode.c`](https://github.com/CrispStrobe/ack/blob/7afa32a0a0f13e865fa2e8104e442689005cd627/lang/basic/src/gencode.c)
  unconditionally emits startup channel-zero setup and `_opnchn` through
  `prolog2()` / `gendata()`.
- [`file.c`](https://github.com/CrispStrobe/ack/blob/7afa32a0a0f13e865fa2e8104e442689005cd627/lang/basic/lib/file.c)
  opens the file for reading and raises error 28 on failure.
- [`error.c`](https://github.com/CrispStrobe/ack/blob/7afa32a0a0f13e865fa2e8104e442689005cd627/lang/basic/lib/error.c)
  names error 28 `File not found`; [`trap.c`](https://github.com/CrispStrobe/ack/blob/7afa32a0a0f13e865fa2e8104e442689005cd627/lang/basic/lib/trap.c)
  exits with `-1` without a BASIC handler, producing DOS exit byte 255.

Existing ACK change
[`abebd5134c80a9e0d6c2b15c5c8ee411f8f7b42d`](https://github.com/CrispStrobe/ack/commit/abebd5134c80a9e0d6c2b15c5c8ee411f8f7b42d)
embeds DATA text in the executable and removes the startup sidecar open. That
change is in the earlier candidate's ancestry. Its source change agrees with
the observed absence of a file-open call. This diagnosis did not rebuild an
isolated commit or perform a compiler bisect.

## Reproduce

Use a clean engine checkout at the exact revision above and the original
`2026-11-29-matrix` directory. The script requires explicit locations and
refuses to overwrite an existing receipt:

```sh
node diagnose-dos-basic-data.mjs \
  --bw-board /path/to/bw-board-at-f9164caa \
  --matrix /path/to/projects/ack/results/2026-11-29-matrix \
  --output /path/to/new-dos-basic-data-trace.json
```

The retained artifact is 19,992 bytes, SHA-256
`6d3a1a491f8e66a6e35c027157e712f485bfa7b566922188330d6746b04c009d`;
the earlier candidate is 20,256 bytes, SHA-256
`5398bcc7370ccc38b53c05b49ce434882c844abd9f1c52b1dcfa8e48ef9a4ada`.
The receipt binds the observer's exact source digest. Original artifacts and
their original failed runtime receipts remain unchanged.
