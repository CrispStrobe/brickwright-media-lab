# Corsham xKIM

Run `./build.sh` with an AS65-compatible assembler on PATH or set `AS65` to
its executable. The build retrieves the pinned [Corsham source](https://github.com/CorshamTech/xKIM/tree/0ce44974504514563e86cdf84ac8a9848b8bcdb5)
and produces an 8 KiB `xKIM.bin`. The qualified build used
[aigrette65 0.2.0](https://tangled.org/jcollie.dev/aigrette65/commit/f29675b868c945e5f339a77d308e31a59375e9ab)
and produced SHA-256 `e10ea3d5fc57eb6293a540fa8b7d16ab8297146517b72c2158876279dee917c2`.

On Apple Silicon or Linux x86-64, the helper can build the pinned assembler
using a SHA-256 verified Zig 0.17.1 download. Set `ZIG` to an existing Zig
0.17 compiler to reuse it. On Linux x86-64 the helper compiles the pinned
assembler directly with Zig's native backend to reduce cold build time. The
helper cleans up its temporary source and toolchain.

```sh
assembler="$(./prepare-assembler.sh /path/to/assembler-output)"
AS65="$assembler" ./build.sh
```

In Brickwright, open **File → Machines → KIM-1 → Corsham xKIM**. Choose the
locally built ROM. Under storage, choose **Loose files** for individual 8.3
files or **FAT image** for a FAT12, FAT16 or FAT32 image up to 128 MiB. A raw
volume or an MBR disk with one primary FAT partition is supported. The image
supplies root files with short names made of ASCII letters, digits, hyphens or
underscores. Run opens Controller. Enter `C` to read the guest clock in UTC,
`D` to list the files or `T` and a filename to display its contents. Enter
`S`, supply the start and end addresses, then enter a filename to save Intel
HEX. Use `L` to reload it. **Export files** saves the session files as a ZIP.
For a mounted FAT disk, **Save image** writes a new `-updated.img` copy
with the guest's root-file changes. It preserves the source disk geometry,
boot code and unrelated entries. The saved image can be mounted again.
The original host files and disk images remain intact. The session accepts up to 64 files,
64 KiB per file and 2 MiB total.

Upstream declares GPLv3. The assembly credits [Ross Archer’s print-immediate
routine](https://www.6502.org/source/io/primm.htm). The ROM is built locally
from the pinned upstream tree. The RTC starts at the host's UTC time. Software using the Corsham
parallel protocol can set it for the current session.

### Check the shield interval timer

Run `./build-timer.sh` with cc65 and Python 3 installed. In Machines, include
`TIMER.HEX` as a loose file and choose **Timer → IRQ** or **Timer → NMI**
before Run. In Controller, send `L`, then `TIMER.HEX`. Send `J` and `0200`
to run the guest program. It enables a 10 ms timer, waits for three interrupts,
disables the timer and prints `TIMER OK`. With **Timer unwired** the same
program prints `NO TIMER INTERRUPT`.

The model uses simulated time at the KIM-1's 1 MHz clock. The timer intervals
span 10 ms to 1 s and the active-low pulse is modeled as four clock cycles.
The wiring represents the shield’s TIMER_OUT connection to the CPU expansion
connector. [Corsham shield firmware](https://github.com/CorshamTech/SD-drive/blob/master/SD-drive.ino)

### Verify without a browser

From the repository root, build the local ROM and timer as above, then run:

```sh
projects/kim1-xkim/build-timer.sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --project kim1-xkim
```

The proof checks the reference ROM hash, enters the monitor through the
emulated TTY, reads the Corsham clock and a mounted file, checks the response
to a missing file, then loads and executes the timer program in three fresh
guests. The unwired case must report no interrupt. IRQ and NMI must each
deliver three ticks. A checkout without the two locally built files reports
an explicit skip.
