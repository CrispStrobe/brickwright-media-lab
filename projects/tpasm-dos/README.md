# Assemble on DOS and run on a KIM-1

Open **File → Machines → 80386 → TPASM 1.12 (DOS)**. Select the official FreeDOS 1.4 Floppy Edition ZIP (or its 1.2 MB `120m/x86BOOT.img`) the TPASM DOS ZIP, and the DJGPP 2.05 ZIP. The starter opens in the ASM editor. You can replace it with your own ASCII source.

1. In Code, change `lda #$2A` to `lda #$2B`. Click **Assemble (TPASM)**. The 386 runs TPASM inside FreeDOS. Wait for `PROG.HEX ready` in Controller.
2. Click **PROG.HEX** in Controller to download the Intel HEX file. **Save image** also preserves the source, listing and HEX inside the floppy.
3. Open **File → Machines** and search for **KIM-1: Wired I/O**. Open the circuit. Open the KIM-1 Code tab, choose **Open…**, select the downloaded HEX and click **Load and run**.
4. The KIM-1 executes at `$0200`, stores `$2B` in zero-page RAM at `$0010`, and stops at BRK. The unedited example stores `$2A`.

The pinned upstream V1.12 DOS release can treat ordinary 6502 memory operands, such as `sta $10`, as relative offsets. The verified starter uses `sta $10,x` with X cleared first. Check the listing when trying other addressing modes. [Upstream opcode-mask and operand selection](https://github.com/SuperIlu/TPASM/blob/35ff0711532c71f3657d4ca972488a1dfdf10884/processors/6502.c)

## Packages and source

- [FreeDOS 1.4 Floppy Edition](https://download.freedos.org/1.4/FD14-FloppyEdition.zip)
- [TPASM V1.12 DOS ZIP](https://github.com/SuperIlu/TPASM/releases/download/V1.12/tpasm-1.12-dos.zip), SHA-256 `09158e0b7b32b5b3e92e382e6bdc0c689de1da0085a77b04f334ab41cc5d5301`. Brickwright reads the unmodified `tpasm.exe`, its manual and license, and the release’s supplied `CWSDPMI.EXE`. The extender has the same bytes as `CWSDPR0.EXE` in the [FreeDOS CWSDPMI package](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/tools/cwsdpmi.zip). That package contains the extender source and copyright notice. TPASM’s license grant and the extender’s terms apply separately. [TPASM GPL version 2 source grant](https://github.com/SuperIlu/TPASM/blob/35ff0711532c71f3657d4ca972488a1dfdf10884/tpasm.c)
- [DJGPP 2.05 development kit](https://www.delorie.com/pub/djgpp/current/v2/djdev205.zip), SHA-256 `4557dfb6c161d326680ae5fa71f0098ac49425a1b11b90a020b83162eb705dda`. The selected ZIP supplies only `EMU387.DXE` and the two license notices. The startup script enables software floating point for the 386 profile. [DJGPP software coprocessor setup](https://delorie.delorie.com/djgpp/v2faq/faq11_1.html)
- The original KIM-1 starter is BSD-3-Clause code in `overlay/scratch-gui/src/lib/bw-machines/tpasm-dos.js` in Brickwright.

## Reproduce

```sh
node scripts/verify-tpasm-machine.mjs http://127.0.0.1:8765/ x86BOOT.img tpasm-1.12-dos.zip djdev205.zip
```

The QEMU control with hardware floating point disabled assembled the starter to `A2 00 A9 2A 95 10 00` at `$0200`. Those bytes ran unchanged in the KIM-1 engine and stored `$2A` at `$0010`. The invalid-opcode control retained the listing with one error and created no HEX file. In Chromium the Code edit produced :07020000A200A92B951000DC in the exported Intel HEX. The file matched the copy on the saved 386 floppy. The KIM-1 imported the same HEX and stored $2B in RAM.

## Headless FreeDOS and KIM-1 check

From the Media Lab root, use Node.js and unzip with the Board checkout used
by Media Lab CI.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --project tpasm-dos
```

This runs the hosted TPASM and software coprocessor archives on the
published FreeDOS 386 AT floppy. It assembles the edited source, captures
the floppy, and loads its Intel HEX on a KIM-1. The program stores `$2B` at
`$0010` and returns to the monitor. A second build in the same DOS session
deliberately fails and checks that the diagnostic listing survives and the
previous HEX is removed.
