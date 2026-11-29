# MikeOS 4.7 on the 386 AT

Use the publisher’s [MikeOS 4.7.0 release ZIP](https://mikeos.sourceforge.net/mikeos-4.7.0.zip)
or extract `mikeos-4.7.0/disk_images/mikeos.flp`. The ZIP includes the
source and the release’s [BSD-3-Clause notice](LICENSE.TXT). Brickwright
reads the selected file locally. The release has these SHA-256 values.

| File | SHA-256 |
| --- | --- |
| `mikeos-4.7.0.zip` (787400 bytes) | `c7490936c527213a1413595f2b5005fc32a6af77f231aa1dcd17579f055da1f2` |
| `mikeos.flp` (1474560 bytes) | `e48ff6be7482589deeb190c2fd7cc265f180cfa98595bf42980efdb0cd94a9c0` |

Open **Machines → 80386 → MikeOS 4.7** and select the ZIP or floppy.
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
