# PDOS/86 on the PC/XT

Open **Machines → 8086 → PDOS/86** in Brickwright and select **Run** to
download the floppy from Media Lab. The info panel also links to the
[original floppy](https://www.pdos.org/flop360.img) for local import.
Brickwright checks the floppy size and SHA-256 before booting.

The checked-in copy of `flop360.img` is byte-for-byte identical to the
publisher image. It is 368,640 bytes and its SHA-256 is
`e977ac9a1c95d283777dbcb0a25e913d977770c6ebbc47ebdda10e46b7d75e0f`.

Wait for the PCOMM command prompt in Controller. The initial loader can
take several minutes at the emulated XT clock. Click the CGA screen to
focus the keyboard.

Run `DIR` to list files and `TYPE README.TXT` to read the disk notice.
For file writes, choose **Machines → 80386 → PDOS/86 (AT with RTC)** and
run the same image. The AT clock supplies the date PDOS needs when
creating files. In Controller, run `COPY README.TXT CHECK.TXT` and then
`TYPE CHECK.TXT`. `VER` can stall on XT.

The project's source notice dedicates the code to the public domain and
links to CC0. The upstream floppy notice also dedicates the disk to the
public domain. Its `README.TXT` calls it PDOS/386. The kernel's startup
banner identifies PDOS/86, and the floppy's three boot files match those
in the publisher's UC8086 image byte for byte.

[Upstream disk and UC8086 listing](https://www.pdos.org/hist2.htm) · [PDOS source notice](https://github.com/pdos-project/pdos/blob/0fe81209e78d022b40301f86f97c7f4d3e406d0a/readme.txt)

The Brickwright browser check rejects a changed image, boots from the
named Machines entry, types commands through Controller, and toggles
full screen. Pass `at` as the third argument to check the AT entry and its
write and read-back path. [Browser check](https://github.com/CrispStrobe/brickwright/blob/a30777416341fdc875a579d0d684da47d18a06f4/scripts/verify-pdos86-machine.mjs)

## Headless checks

The Media Lab verifier checks the original floppy’s SHA-256, boots the XT,
and runs DIR and TYPE through the real keyboard and CGA console. The separate
AT check copies the README, compares the added file byte for byte, and opens
the captured floppy on a fresh machine to read it again.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --project pdos86
BW_BOARD_DIR=/path/to/bw-board node projects/pdos86/proof.mjs --at
```

The AT check requires two guest boots. Brickwright’s named Machines entries
can also reopen the saved floppy after the corresponding [app update](https://github.com/CrispStrobe/brickwright/pull/2311).

## MIT AT/CGA path

The public-domain floppy also reaches PCOMM on the functional 386 with
[the MIT cw-board BIOS](LICENSE-BIOS-MIT). This build enables IRQ1 on the AT
8042 controller before standard cw-board POST. It needs no VGA option ROM.
The preset write-protects the floppy. AT RTC services are outside this build.

PCOMM opened at about 88 seconds of guest time in CrispEmu. The BIOS screen
can remain unchanged until the kernel has loaded. The verifier checks the ROM
and floppy hashes and runs DIR and TYPE at the real prompt:

```sh
BW_BOARD_DIR=/path/to/cw-board node projects/pdos86/proof.mjs --mit-at
```

Rebuild the [pinned BIOS source](https://github.com/CrispStrobe/cw-board/tree/d6bbc06c8a1b9fd37ddd78d0fb4a7ab31cee600b)
with `node scripts/build-bios.mjs --at-keyboard` and compare
`rom/bios-at.bin` with `at-bios.rom`.
