# Pascal-M direct SPI qualification

The guest replay used bw-board `0daa6e54de3c6007f772acfdabf2e8addbaafcd4`,
the Brickwright KIM monitor at 300 baud and the direct-SPI CP/M-65 profile.
The three existing minimal archives retained their checksums and passed cold
boot, DIR, TYPE, rename and raw-disk reopen. The Pascal replay used the pinned
original SPI archive. The development SPI archive was used for the native BDOS
probe. The caller supplies both the upstream ZIP and any saved working image.

## Pinned upstream inputs

The [CP/M-65 source revision](https://github.com/davidgiven/cpm65/tree/ff7f5f938607195c562e53f0a4558086aab4663a)
includes the [KIM-1 disk recipe](https://github.com/davidgiven/cpm65/blob/ff7f5f938607195c562e53f0a4558086aab4663a/src/arch/kim-1/build.py)
and [Pascal-M build definitions](https://github.com/davidgiven/cpm65/blob/ff7f5f938607195c562e53f0a4558086aab4663a/third_party/pascal-m/build.py).
The file digests are for the guest-visible bytes, assembled from the SPI CP/M
directory extents and truncated to the final record length.

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| `kim-1-sdcard.zip` | 33,556,529 | `156090198dfda6b4edd82320c80fa05a543f057f0f267c451e85bbcf041fad7d` |
| `diskimage.raw` | 33,554,432 | `c04b34ca8a5e8d9b0374f846b8f2f783ae8c3ef535bfe4c1eb93254ebae846e8` |
| `bootsd.pap` | 952 | `6be9f369d0bdf1f2368510aed42af99fcaa8e66ceb6b24cda322d4d0ddc2a36c` |
| `CCP.SYS` | 2,151 | `005c43e988bc8ba7a85bd4db1f2983c192bbf1bb1330a902639bc1399d3cd877` |
| `BDOS.SYS` | 3,975 | `d84693fd23e9669db4472bf9c7cbfe50b44776739c61923dffd5ceca0f25127d` |
| `PINT.COM` | 5,114 | `6d60b62725e2eb0888b1a6a7a5b6c2bc9cfd1f696e0ad59ba34cececd4d8cb4a` |
| `PASC.OBB` | 25,856 | `246cb2bc5c67666dacbaad3e7d6108205a1ef4f8ef53545049f85c3e4bc3341d` |
| `PLOAD.COM` | 2,948 | `fd3205b2fb904ec8961c9503ea8c1bb83a95918604c96600c3a6c5e9175323b5` |
| `PASC.PAS` | 169,308 | `e823bc38e1dba2a0ae4cff3778d3b776671090e28362cb6b302cde6cb24f1f70` |
| `HELLO.PAS` | 72 | `8652a6a36ab5951ae6dfa45334c2787858067fd2fbf13e65d82669687fdafe98` |

`PINT.COM` comes from `pascalmint2k1.S` linked against CP/M-65 and BDOS
support. `PLOAD.COM` comes from `loader.c` linked against CP/M-65 and the
LLVM-MOS C runtime. `PASC.PAS` comes from `cpascalm2k1.pas`. The upstream
build compiles that source through a Free Pascal host bootstrap, then runs
the guest loader to produce `PASC.OBB`. The host compiler is a build input.
The disk recipe copies `HELLO.PAS` from `cpmfs/hello.pas`.
The original [CP/M-65 BSD-2-Clause notice](https://github.com/davidgiven/cpm65/blob/ff7f5f938607195c562e53f0a4558086aab4663a/LICENSE)
and [Pascal-M MIT notice](https://github.com/davidgiven/cpm65/blob/ff7f5f938607195c562e53f0a4558086aab4663a/third_party/pascal-m/LICENSE)
identify the source grants. The upstream release workflow fetches LLVM-MOS
SDK `latest`. GitHub records the SPI asset upload on 2026-04-05, during
the [autorelease run for the pinned commit](https://github.com/davidgiven/cpm65/actions/runs/24000092761).
The run logs have expired. The reconstruction used
[LLVM-MOS SDK v23.0.0](https://github.com/llvm-mos/llvm-mos-sdk/releases/tag/v23.0.0),
published on 2026-03-10, and reproduced the publisher's guest bytes. Its
[SDK source commit](https://github.com/llvm-mos/llvm-mos-sdk/tree/45371581201110552a51b3b1de2aae1a0b0af89c)
is `45371581201110552a51b3b1de2aae1a0b0af89c`. The compiler reports
LLVM-MOS `7d28431a7a8967830045a2e96aa0d4617564d0fd`. The macOS SDK archive
SHA-256 is `4f42fc161845a2ad39e066ac0eb4d767b0cc0fc3d9c671fb3ede5e045b271e95`.
The corresponding Linux archive has SHA-256
`2f52cfd8e0fc60f5b7b856229d19eaa126041f95c44f5998f12da77f81f9b535`.

## Rebuild from source

Use a fresh checkout of the pinned CP/M-65 commit, the verified LLVM-MOS SDK,
Free Pascal 3.2.2, GNU Make 4.3 or later, a host C compiler, pkg-config with
Readline visible, `chronic` from moreutils, Python 3 and `shasum`.
The tested host was macOS 26.2 on arm64 with Rosetta available. On a
Homebrew install where Readline is keg-only, add
`$(brew --prefix readline)/lib/pkgconfig` to `PKG_CONFIG_PATH`.

```sh
./rebuild-pascal-spi.sh /path/to/cpm65 /path/to/llvm-mos/bin /path/to/new-output
```

The recipe builds only the necessary targets in CP/M-65's `.obj` directory,
runs the rebuilt guest loader over the Free Pascal bootstrap output, and
checks [nine fixed SHA-256 digests](PASCAL-SPI-SHA256SUMS) before copying
the files into the new output directory. The paper tape encoder reproduces
the publisher's 24-byte MOS Technology records. The BIOS is the exact
1,522-byte prefix of the original SPI disk's boot region.

The arm64 macOS SDK's native `elftocpm65` uses a host-dependent, 20-byte
`Elf32_Sym` stride for the 16-byte MOS symbol entries. Its diagnostics
reported invalid relocation addresses. The recipe uses the x86-64 slice
of the same post-link binary on Apple Silicon. It also passes the drive
options to `cpmemu` before the loader argument so Darwin's `getopt` reads
them. The rebuilt loader resolved 94 procedures from the bootstrap OBP
and produced a byte-identical `PASC.OBB`.

## Linked runtime and notices

A second link with LLD map and archive extraction reporting reproduced the
same COM bytes. CCP pulls in the SDK BIOS bridge, while BDOS links CP/M-65
source objects. PINT uses CP/M-65's `bdos.a(bdos.o)` and the MOS SDK CP/M-65
`libc.a` members `bios.S.obj` and `pblock.S.obj`. PLOAD uses
CP/M-65's `cpm65.a(printi.o)` and the SDK CP/M-65 C runtime and startup code,
including `init-stack.S.obj`, `zero-bss.c.obj`, `bios.S.obj`, `cpm.S.obj`,
`pblock.S.obj`, `registers.S.obj` and `stack.S.obj`. LLD also extracted
SDK libc and common compiler-rt objects for LTO. The extraction list
includes candidates that LTO can subsequently discard.

Free Pascal and `cpmemu` are host build tools. The guest compiler is the
Pascal-M M-code produced by the bootstrap. A downloadable archive must carry
the CP/M-65 and Pascal-M notices linked above, the
[LLVM-MOS SDK notice](https://github.com/llvm-mos/llvm-mos-sdk/blob/45371581201110552a51b3b1de2aae1a0b0af89c/LICENSE)
(SHA-256 `39ea21bdf141321ce1cd7dc259236bc3e80ae7448edc3899d1e96094bd262e50`),
and the [compiler-rt notice](https://github.com/llvm-mos/llvm-mos/blob/7d28431a7a8967830045a2e96aa0d4617564d0fd/compiler-rt/LICENSE.TXT)
(SHA-256 `1a8f1058753f1ba890de984e48f0242a3a5c29a6a8f2ed9fd813f36985387e8d`).
The bundle includes that notice's
[compiler-rt credits](https://github.com/llvm-mos/llvm-mos/blob/7d28431a7a8967830045a2e96aa0d4617564d0fd/compiler-rt/CREDITS.TXT)
(SHA-256 `a9901f47a089da41e4690682d00ce4cedaa2baf41fedbe79beee366d43ac2461`).
The six files' remaining allocation bytes are zero-filled. The boot region
after the 1,522-byte BIOS contains only `$E5` padding.

The local preparation script keeps `CCP.SYS`, `BDOS.SYS`, `PINT.COM`,
`PASC.OBB`, `PLOAD.COM`, and `HELLO.PAS` at their original SPI allocation
blocks. The ZIP produced in the local replay was 61,258 bytes. The runner
checks the raw disk and tape independently of the ZIP compressor.
