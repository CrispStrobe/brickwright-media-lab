# Tiny BASIC for KIM-1

Bob Applegate’s Tiny BASIC runs with the Brickwright monitor and a KIM-1 RAM
expansion through $13FF. It gives you a BASIC interpreter over serial, including
immediate expressions, numbered statements, LIST and RUN. This build uses
the original plain KIM environment with disk features disabled.

Open **Machines → KIM-1 → Tiny BASIC for KIM-1** in Brickwright and wait for
the Controller prompt. Commands and variable names are uppercase. Try
`PRINT 7*6`, then enter these lines one at a time.

```basic
10 LET A=6
20 PRINT "TOTAL";A*7
30 END
LIST
RUN
```

## Save and reload a listing

The command-line helper loads a numbered ASCII file through the emulated
serial port. It asks Tiny BASIC for `LIST`, runs the program, and can write
the guest's listing as a host file. Each command boots a fresh KIM-1.

```sh
export BW_BOARD_DIR=/path/to/bw-board
node run.mjs total.bas --save saved.bas
node run.mjs saved.bas
```

Both runs print `TOTAL42`. Edit line 10 in `saved.bas` to `10 LET A=7` and
the next run prints `TOTAL49`. A saved listing is plain BASIC source. The
helper accepts LF, CRLF or CR line endings, with up to 79 ASCII characters
per input line. Use `--list-only` for programs that require keyboard input.
Give `--save` a new filename to preserve existing files.

The proof also edits line 10 through Tiny BASIC itself, captures `LIST`,
loads it on a fresh machine, and checks the new result. Save and reload use
the host file and the guest serial port. This exercise does not require the
interpreter's Corsham disk commands.

## Media and source

- [tinybasic.bin](tinybasic.bin), 3,002 bytes at $0200, SHA-256 `8e53ea85a2e5155918df2f2ed96495f36373efb5d12e8062e853c8ec534261d9`.
- [Corresponding source](tinybasic-source.zip) and [GNU GPL version 3](COPYING).
- [Corsham Technologies upstream source and license grant](https://github.com/CorshamTech/6502-Tiny-BASIC/tree/992fa916f20551cfd1f36877252291355ee73528).

The build script selects the upstream KIM mode and translates the AS65 syntax
to 64tass. The replacement signed comparison, division and inline-string print
routines are in [kim1-routines.asm](kim1-routines.asm). The ZIP contains the
ready-to-assemble source and the build scripts.

```sh
git clone https://github.com/CorshamTech/6502-Tiny-BASIC.git corsham-basic
git -C corsham-basic checkout --detach 992fa916f20551cfd1f36877252291355ee73528
python3 build.py corsham-basic tinybasic.bin --source tinybasic-source.zip
BW_BOARD_DIR=/path/to/bw-board node proof.mjs
```

With the extracted source ZIP, use
`64tass --case-sensitive --m6502 --nostart -o tinybasic.bin mytb.asm`
to assemble without a Git checkout. The recorded build used 64tass 1.60.3243.
