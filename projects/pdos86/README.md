# PDOS/86 on the PC/XT

Open **Machines → 8086 → PDOS/86** in Brickwright. The info panel links to
the upstream `flop360.img`. Save the image locally and select it in the
PDOS/86 row. Brickwright checks its size and SHA-256 before booting it.

Wait for the PCOMM command prompt in Controller. The initial loader can
take several minutes at the emulated XT clock. Click the CGA screen to
focus the keyboard.

Run `DIR` to list files and `TYPE README.TXT` to read the disk notice.
For file writes, choose **Machines → 80386 → PDOS/86 (AT with RTC)** and
select the same image. The AT clock supplies the date PDOS needs when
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
