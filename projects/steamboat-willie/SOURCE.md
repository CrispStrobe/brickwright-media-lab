# Steamboat Willie decoder ROM source

The original decoder comes from NormalLuser’s Ben Eater 6502 project at
commit `85bf2fb37f08fd592cc8c1c7c1f381521f108060`. See the accompanying
`LICENSE` and the [upstream source tree][upstream].

The Brickwright boot assembly copies the original decoder to RAM and
implements the VGA sync interrupt handler. The build script adjusts
assembler syntax while preserving the original decoder instructions and data.

To rebuild the 32 KiB ROM, place 64tass 1.60.3243 on `PATH` or set
`TASS64` to its path. Run this command next to `boot.asm` and `decoder.asm`:

```sh
node build-rom.mjs rebuilt.rom
cmp rebuilt.rom steamboat.rom
```

The two Machines manifests reference the publisher’s original SD files
by immutable URL and SHA-256. Those files are downloaded when the selected
manifest runs. The ROM and its corresponding source are together in this
directory.

[upstream]: https://github.com/NormalLuser/Ben-Eater-Bad-Apple/tree/85bf2fb37f08fd592cc8c1c7c1f381521f108060
