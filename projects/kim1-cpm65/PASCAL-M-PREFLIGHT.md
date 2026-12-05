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
The run logs have expired. [LLVM-MOS SDK v23.0.0](https://github.com/llvm-mos/llvm-mos-sdk/releases/tag/v23.0.0)
was published on 2026-03-10, and [v23.0.1](https://github.com/llvm-mos/llvm-mos-sdk/releases/tag/v23.0.1)
on 2026-04-24. Use v23.0.0 as the first reproduction candidate. The exact
linked SDK build and runtime members still need verification before
publishing a curated downloadable Pascal archive.

The local preparation script keeps `CCP.SYS`, `BDOS.SYS`, `PINT.COM`,
`PASC.OBB`, `PLOAD.COM`, and `HELLO.PAS` at their original SPI allocation
blocks. The ZIP produced in the local replay was 61,258 bytes. The runner
checks the raw disk and tape independently of the ZIP compressor.
