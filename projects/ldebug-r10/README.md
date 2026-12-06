# lDebug r10 on the FreeDOS 386 AT

Open **Machines → 80386 → lDebug r10 (DOS)**. Select an official
[FreeDOS 1.4 Floppy Edition](https://download.freedos.org/1.4/FD14-FloppyEdition.zip)
release ZIP or `120m/x86BOOT.img` and the original
[lDebug r10 release ZIP](https://pushbx.org/ecm/download/ldebug/ldebug10.zip).
Brickwright imports the uncompressed real-mode `bin/ldebugu.com` and
`license.txt` locally. The rest of the archive stays outside the guest
floppy. The debugger’s authors offer their contributions under MIT,
BSD-2-Clause, or Fair. The release includes the notices for those
choices and identifies its public-domain contributions.
[lDebug manual](https://pushbx.org/ecm/doc/ldebug.htm)

| File | SHA-256 |
| --- | --- |
| Original release ZIP (4302680 bytes) | `3a44acb4559fec4c65abe9b3971f487d3e18305543975af907e0894a31448821` |
| `bin/ldebugu.com` (130048 bytes) | `2550b7e95cc473f9128270fcaca1560dd3f3bc48c5b0626bc836fae694710fb1` |
| `license.txt` | `c81134055480d51ee336524d9b00f027091d309b93e184fad52034a126378cfc` |
| `BRANCH.COM` assembled with TinyASM | `b2beef4e2347c07849f1a2a321b7f2acbf797fc292e840cec61ff616bfb5a513` |

The original [branch exercise](branch.asm) is [MIT](LICENSE). Rebuild
it with TinyASM 2020-11-27a using `TINYASM -f bin BRANCH.ASM -o BRANCH.COM`.
It compares AX with 002A and displays which path it took.

## Trace and change the result

1. Click the Controller screen. Type `G 103` to break before `CMP`.
2. Type `T` to execute the comparison and stop at `JNZ`.
3. Type `G`. The program prints `PATH: EQUAL`.
4. Type `Q`, then `LDEBUGU BRANCH.COM` at the FreeDOS prompt.
5. Type `G 103`, then `R AX 2B`, then `T`. Type `G` again to see
   `PATH: DIFFERENT`. Type `Q` to return to FreeDOS.

Chromium verified AX=002A at IP=0103, single-step to IP=0106, and
both branch results after editing AX. The check used the Controller
keyboard in full screen and returned to the FreeDOS prompt with Q.

## Headless verification

From the Media Lab root, use `unzip` and the Board checkout pinned by CI.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --project ldebug-r10
```

The check uses the reviewed lDebug archive and FreeDOS floppy in
[the DOS guest media directory](../dos-guest-media/). It runs offline.
The checked-in `branch.com` is the 57-byte exercise built from `branch.asm`
and matches Brickwright’s lesson. The proof validates the archive, its
selected executable and license, the exercise, and the boot floppy before
running either debugger session. It checks both branch results using
keyboard input and VGA text memory on a booted FreeDOS machine.
