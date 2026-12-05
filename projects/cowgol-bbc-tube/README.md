# Cowgol BBC Tube compiler disk

Fetch the original 200 KiB DFS disk and its execution receipt, and verify both:

```sh
./fetch.sh
node --test proof.test.mjs
```

The [supplier archive](https://github.com/CrispStrobe/cowgol/tree/e4c3b8009789beb1da07b5e12787b8953a2a2728/reports/bbc-ca65-20261204/download) is pinned by commit and by SHA-256 for both files. The archive proof also checks the bytes of all eight disk members against the receipt. The disk carries the Cowgol compiler, runtime, headers, an example and a boot script. Its notices are [Cowgol's BSD-2-Clause notice](COPYING) and the [Lemon parser generator notice](LICENSE.lemon.md).

The supplier replay exercised a failed parse, all three compiler stages and the Mandelbrot output in a Tube emulator. The replay assembled the generated code with host ca65/ld65, then compared the 2,440 output bytes to its reference. [Reproduce the supplier run and build](https://github.com/CrispStrobe/cowgol/blob/e4c3b8009789beb1da07b5e12787b8953a2a2728/doc/core-build.md#build-the-bbc-tube-compiler-disk).

Media Lab's proof covers archive integrity. The Brickwright BBC Tube route needs its own runtime replay before this disk can be offered as a runnable Machines entry. A guest-native assembler and physical autoboot remain open.
