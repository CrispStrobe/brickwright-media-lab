# MikeOS 4.7 on the 386 AT

## Direct boot

Both **MikeOS 4.7** and **MikeOS BASIC** in Brickwright Machines can download
the [minimal MikeOS floppy](mikeos-4.7-minimal.flp). It contains the boot sector,
kernel with BASIC, the LINES graphics demo and the original BSD-3-Clause notice.
Its SHA-256 is `c83c27fcdcffa295454a4c2b6a07e85aabb8b6d43a940cf8a8e4f46564dc6dd5`.

The image uses a fresh FAT12 filesystem. To reproduce it, download the pinned
publisher ZIP below and use Python 3:

```sh
python3 prepare-floppy.py mikeos-4.7.0.zip mikeos-4.7-minimal.flp
```

The builder checks the complete release ZIP and places only the reviewed
components onto the new floppy. To rebuild those components from source
as well, add `--reassemble` with NASM 3.02 on your path. This mode compares
each assembly result to the publisher's binary before creating the disk.
Both modes produce the same disk. NASM 2.16 emits different kernel bytes.

## Original release

Use the publisher’s [MikeOS 4.7.0 release ZIP](https://mikeos.sourceforge.net/mikeos-4.7.0.zip)
or extract `mikeos-4.7.0/disk_images/mikeos.flp`. The ZIP includes the
source and the release’s [BSD-3-Clause notice](LICENSE.TXT). Brickwright
reads the selected file locally. The release has these SHA-256 values.

| File | SHA-256 |
| --- | --- |
| `mikeos-4.7.0.zip` (787400 bytes) | `c7490936c527213a1413595f2b5005fc32a6af77f231aa1dcd17579f055da1f2` |
| `mikeos.flp` (1474560 bytes) | `e48ff6be7482589deeb190c2fd7cc265f180cfa98595bf42980efdb0cd94a9c0` |

Open **Machines → 80386 → MikeOS 4.7** and run. Use the optional local image chooser for the publisher’s ZIP or floppy.
The drive uses 80 cylinders, two heads and 18 sectors per track.
The bundled AT BIOS reads floppy type 4 from CMOS. Click the Controller
screen and choose **Cancel** for the guest command line. Enter
`SIZE LINES.BIN` to check the demo’s file size. Enter `LINES` for the
320 × 200 VGA demo. Press Esc to reboot to the MikeOS welcome menu. Return to the command
line and use **Save image** to export the guest floppy.

The [MikeOS User Handbook](https://mikeos.sourceforge.net/handbook-user.html)
describes the program menu, BASIC interpreter, disk utilities and monitor.

In Chromium, the original ZIP booted to the welcome menu, Controller
read the 179-byte LINES.BIN file size, and the demo rendered in full
screen. Esc rebooted the guest. After the reboot, the guest copied
LINES.BIN to SAVED.BIN. The exported FAT12 floppy contained both
files with identical bytes.

## Headless check

Run the published floppy against the same 386 AT profile from a Media Lab checkout:

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --project mikeos-at
```

The check boots to the command line, reads the 179-byte LINES.BIN entry, verifies
the 320 × 200 VGA output, and reboots with Esc. MikeOS then copies the demo to
SAVED.BIN. A fresh machine boots from the captured floppy and reads the new file.

## BASIC from Code

Choose **Machines → 80386 → MikeOS BASIC** and run. The same local image override is available. The [tile calculator](samples/tiles.bas) opens in
BAS and runs in Controller. Type the number of tiles across and press
Enter. The sample multiplies your input by the seven rows. Edit the row
count and rerun with **MikeOS BASIC** in Code or the green flag.

MikeOS BASIC uses unnumbered source and one-letter numeric variables.
The launcher writes your ASCII source as `AUTORUN.BAS` to a fresh copy
of the original floppy for every run. **Save image** exports that session
copy with the source. The original sample is [MIT](samples/LICENSE).

The Chromium test entered 6 in Controller and checked results of 42, 48
and 54 after editing the row count and rerunning through Code and the
green flag. The exported FAT12 image contained the last valid listing.
