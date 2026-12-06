# ACE KIM keypad computer

This pair contains A.C. Wright's MIT-licensed BIOS 1.8 and KC Monitor 1.1.
Run `./fetch.sh` to verify the pinned upstream binaries against the copies here.
Run the offline proof from the repository root with the supplied emulator.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --project ace-kim --json
```

The proof checks both ROM digests, dismisses the splash with ESC, and writes
`$5A` at `$0800` using INS. It enters a six-byte program at `$0810` using the
keypad, runs it with UP, and checks that the program returns to the monitor
after storing `$2A` at `$0880`. After reset it edits the immediate operand,
reruns the program and reads `$36` on the LCD.

For the additional serial round trip, use a Board checkout containing the
[ACE KIM ACIA interrupt fix](https://github.com/CrispStrobe/bw-board/commit/7ff3433e08006a73ac19b28219e96ccf5ccf80dc).

```sh
BW_BOARD_DIR=/path/to/bw-board node projects/ace-kim/proof.mjs --serial
```

This dismisses the splash over serial, deposits a byte, runs the edited
program from the keypad, and reads back a subsequent keypad edit over serial. The
default CLI check exercises the keypad on Media Lab's current Board pin.

- [BIOS source and release](https://github.com/acwright/6502-BIOS/tree/932021a429bf2c9cdc3a9cbd6a974bef9268e183)
- [KC Monitor source](https://github.com/acwright/6502-KIM/tree/b01b5dcda9409385188abab4ec47bed237dac3c0)
