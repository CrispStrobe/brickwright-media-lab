# CP/M-80 software (Z80)

Original BSD-2-Clause programs for the Brickwright Z80. The workbench boots
CP/M 2.2 with both programs and a short guide on drive A. Each program is also
available as a standalone `.COM` with its source and a reproducible build.

## What's here

| Program | Source | Built with | Does |
|---|---|---|---|
| `sieve.com` | `src/sieve.c` + `src/crt0.s` | **SDCC** (C → Z80) | prints the primes below 50 via BDOS 2 — a real cross-compiled C program |
| `hello.com` | `src/hello.asm` | **pasmo** (Z80 asm) | prints a greeting via BDOS 9 and returns to `A>` |

Both are proven on BrickWright's CP/M layer:

```
sieve.com → Primes below 50 (SDCC C on CP/M):
            2 3 5 7 11 13 17 19 23 29 31 37 41 43 47
hello.com → Hello from CP/M 2.2 on BrickWright!
```

## Run it

In Brickwright, open **Machines**, paste the raw URL of the
[workbench manifest](workbench.brickwright-media.json) into **Import**, then
run the imported **CP/M 2.2 Workbench (Z80)**. At the `A>` prompt, try:

```text
DIR
TYPE GUIDE.TXT
HELLO
SIEVE
REN COPY.TXT=GUIDE.TXT
TYPE COPY.TXT
ERA COPY.TXT
DIR
```

All commands share the same drive A. Each fresh launch restores the original
RAM disk. For a single-program run, the default [media manifest](brickwright-media.json)
still launches Sieve in the `com` slot.

The repeatable proof uses the same workbench manifest, DRI's CCP and BDOS, and
Brickwright's disk BIOS. It checks all three file hashes, the file listing,
both programs, and the rename and erase effects. The CP/M redistribution grant
is recorded in [bw-board](https://github.com/CrispStrobe/bw-board/blob/master/roms/cpm/PROVENANCE).

```sh
BW_BOARD_DIR=/path/to/bw-board node proof.mjs
```

## Rebuild from source

The committed `.COM`s are ours; `build.sh` rebuilds them **byte-for-byte** so they
are verifiable, not trusted:

```sh
./build.sh          # needs pasmo + sdcc (both free software; apt: pasmo sdcc)
```

SHA-256 of the reproducible output:

```
18ef66fc24ef335ee1b6f8cf78b69996aad73993c484b36b67d128d8b2494fdf  hello.com
8caf606b539ca950bd25f185ce977c69ef57c09278a10b8a2f1b2c791d73d8f9  sieve.com
```

## Roadmap — the wider CP/M ecosystem

This project is the guaranteed-libre baseline. The larger CP/M world is reachable
in stages, and it's worth being straight about which stage each thing is at:

- Add the workbench to the built-in Machines list and qualify its rendered
  Controller session.
- **CP/Mish** (David Given, permissive). Its releases are **bootable disk images
  per machine** (Kaypro II, Nabu, …), not loose `.COM`s, so its programs arrive
  through the real-boot path above (or by extracting them with `cpmtools`).
- **Palo Alto Tiny BASIC and other clearly-PD classics.** Genuinely public-domain
  CP/M programs, added here once each one's provenance is individually vetted.
- **CP/M 3 / Z-System (ZCPR3 + ZSDOS).** These are whole *systems*, not TPA
  programs — they need the banked/CBIOS real-boot path, not the shim. (ZSDOS is
  freeware-with-registration; its terms are checked before it is ever packaged.)

See `docs/RUNNING.md` and `docs/CANDIDATES.md` in this repo for the full CP/M map.

## License

BSD-2-Clause — see `LICENSE`. The build tools (pasmo GPL-3.0, SDCC GPL) are not
distributed here; you install them yourself to rebuild.
