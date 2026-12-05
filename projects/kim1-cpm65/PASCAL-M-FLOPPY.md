# Pascal-M source qualification for Corsham and K-1013

The compact floppy bundles derive from the two pinned CP/M-65 publisher
archives. They use the [same six verified guest files and runtime notices as direct SPI](PASCAL-M-PREFLIGHT.md).
Each bundle includes the CP/M-65 and KIM-1 port attribution, the Pascal-M
MIT license, the LLVM-MOS SDK and compiler-rt notices, and compiler-rt
credits. The original publisher archives include additional programs
outside these bundles.

All four drive-specific binaries rebuilt on arm64 macOS from
[CP/M-65 ff7f5f93](https://github.com/davidgiven/cpm65/tree/ff7f5f938607195c562e53f0a4558086aab4663a/src/arch/kim-1)
with [LLVM-MOS SDK v23.0.0](https://github.com/llvm-mos/llvm-mos-sdk/releases/tag/v23.0.0).
The two BIOS binaries matched the start of their 6,656-byte boot tracks
exactly. The remaining bytes were all E5. Encoding the two rebuilt loaders
at address 0200 reproduced the publisher's MOS Technology paper tapes.
The compact K-1013 IMD container preserves the original sector maps.
On both disks, every retained guest file matched the rebuilt bytes,
with zero padding in the remaining allocation space.

| Drive | Component | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| Corsham | `bootsdshield.bin` | 290 | `3361c56d300bf3aa9efb0be11bae268ad9f3875e5c7b53a8538aaa4b2534d944` |
| Corsham | `bios-sdshield` | 1,598 | `b23a967e97eb697dfd7d9416b7d0d76817a34faea162de4088e7aa95c7319b5d` |
| K-1013 | `boot.bin` | 216 | `c8d92ce3d507eb6ed257bd9fc101f7c80f550a6be8dda86fce7ae2bef44b03d5` |
| K-1013 | `bios-k1013` | 1,751 | `19062c5b7af2d3bec0368c1d0ffd494d36982e0c2f8dbf2886c385996e589036` |

## Reproduce the comparison

Use the source, compiler, host dependencies and notice files described in
the [SPI receipt](PASCAL-M-PREFLIGHT.md). Fetch the pinned floppy inputs with
`fetch.sh`.

```sh
./rebuild-pascal-spi.sh /path/to/cpm65 /path/to/sdk/bin /path/to/shared
gmake -C /path/to/cpm65 MAKEFLAGS=-j2 LLVM=/path/to/sdk/bin \
  src/arch/kim-1/+bios-k1013 src/arch/kim-1/+bios-sdshield \
  src/arch/kim-1/boot/+boot.bin src/arch/kim-1/boot/+bootsdshield.bin
python3 prepare-floppy.py corsham kim-1-sdshield.zip CPM65-LICENSE rebuilt-corsham.zip \
  --pascal PASCAL-M-LICENSE --distribution-notices /path/to/notices \
  --verify-rebuild /path/to/cpm65/.obj /path/to/shared
python3 prepare-floppy.py k1013 kim-1-k1013.zip CPM65-LICENSE rebuilt-k1013.zip \
  --pascal PASCAL-M-LICENSE --distribution-notices /path/to/notices \
  --verify-rebuild /path/to/cpm65/.obj /path/to/shared
cmp corsham-pascal.zip rebuilt-corsham.zip
cmp k1013-pascal.zip rebuilt-k1013.zip
```
