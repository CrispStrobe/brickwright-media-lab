# TinyASM on the 8086 XT

This lesson assembles and runs a DOS COM program inside FreeDOS. The original
[hello.asm](hello.asm) prints a message using DOS interrupt 21h and returns to
the shell. Edit the quoted message while keeping the dollar-sign terminator (0x24) and
the ASCII encoding. This release uses 0x-prefixed hexadecimal and double
quotes for strings.

## Media and source

- Use the official [FreeDOS 1.4 Floppy Edition](https://download.freedos.org/1.4/FD14-FloppyEdition.zip)
  ZIP or its original `720k/x86BOOT.img`.
- The [FreeDOS TinyASM 2020-11-27a record](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/html/en/devel/tinyasm/20250410.1/index.html)
  describes the selected 180716-byte archive. The launcher verifies ZIP
  SHA-256 `7274ad15e3d5d06a4889123640cd947d66bf6cee29138505714ccf099afd4029`.
- The selected archive includes the source and original BSD-2-Clause notice.
  `DEVEL/TINYASM/TINYASM.C` has SHA-256
  `2cec916ad061ee30b849685827f90df73c49f71a484209d646ef155daf6e82bf`.
  `DEVEL/TINYASM/INS.C` has SHA-256
  `07cc253b10f5108ac7390d6e866ae40e64bcf30ee0453a18c90c92de5bf5441d`.
  `DEVEL/TINYASM/TINYASM.EXE` has SHA-256
  `313b94b0260ef094eb9de7a5b508070ccf301b289f577df8e1eea1024f54bb60`.
  Brickwright uses the user's exact package and retains its notice and README
  on the guest floppy. The DOS package's compiler runtime has its own terms.
- The sample is [MIT](LICENSE).

## Run and keep the result

Open **Machines → 8086 → TinyASM (DOS)**. Select the FreeDOS boot media and
TinyASM ZIP. Leave **ASM source** empty for the built-in sample or upload an
ASCII file. Both open in the **ASM** editor. Edit the source and choose
**Assemble & Run (TinyASM)** or press the green flag. Each run boots a new
session copy of the selected FreeDOS floppy. TinyASM assembles `HELLO.ASM`
into `HELLO.COM` and `HELLO.LST`. Controller shows program output and
assembler diagnostics. At the DOS prompt, `BUILD` recompiles the file and
`HELLO` runs the result.

Use **Save image** in Controller to export the floppy. Reopen it with
**Machines → 8086 → Boot a local 8086 floppy**. The boot script runs the saved
COM. Type `TYPE HELLO.LST` to inspect the listing in DOS.

## Check the assembler on the host

Extract `TINYASM.C` and `INS.C` from the pinned ZIP. On macOS or Linux:

```sh
cc -x c TINYASM.C INS.C -o tinyasm
./tinyasm -f bin hello.asm -o hello.com -l hello.lst
```

The unedited sample produces a 33-byte COM with SHA-256
`6f05310d43fcc529218e0ba36dca0a8dbd635480a83208e87ca28184f0a84b1c`.
NASM produced the same bytes from this sample.

## Live result

The Chromium regression launched the pinned FreeDOS image through Machines,
displayed the original and edited program output in Controller, and exercised
full screen. The downloaded floppy contained the edited source, assembler
listing and exact expected COM bytes. After rebooting the downloaded image,
the shell accepted HELLO from the Controller keyboard and ran it again.
An invalid ASM file returned to the shell without a runnable COM.

The Code handoff check reopened the uploaded text in ASM, rebuilt it from the
toolbar and green flag, and exercised the same action from the overflow menu.
Invalid ASCII input is reported through Code help and leaves the previous
guest session available. Invalid assembly syntax is reported in Controller.

## Headless guest verification

From the Media Lab root, use `unzip` and the Board checkout pinned by CI.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --project tinyasm-xt --fetch
```

This downloads the original FreeDOS TinyASM package and boots the verified
FreeDOS 1.4 XT floppy already in Media Lab. The guest builds and runs the
original and edited programs. The test compares the edited COM bytes and
checks the matching source and listing. It then boots a fresh copy of the
saved floppy, runs the edited COM and proves that a failed rebuild removes
the obsolete executable. Omit `--fetch` to rerun with the downloaded archive.
