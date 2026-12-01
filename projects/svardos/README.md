# SvarDOS 20250427 installer and recovery shell

This project checks the publisher's **stable 20250427** 1.44 MB installer
floppy on the functional 386 AT. The image contains EDR-DOS 20250427
(`72ae65f`) and SvarCOM 2025.1.

```sh
projects/svardos/fetch.sh
BW_BOARD_DIR=/path/to/bw-board node projects/svardos/proof.mjs
```

The proof checks the installer language menu, exits to the recovery shell
with Escape, runs `VER` and `DIR INSTALL.COM`, then writes a file to a copy of
the floppy. It checks the file's FAT12 bytes and reads it after a fresh AT
boots the saved copy.

In Brickwright, open **Machines → 80386 → SvarDOS 20250427 installer (AT)**.
Choose the original publisher ZIP or its extracted floppy and select **Run**.
Brickwright checks the SHA-256 before boot. Click the Controller screen for
keyboard input. Press Escape at the language menu to enter the recovery shell
and try `VER` or `DIR INSTALL.COM`.

The rendered dialog booted the original ZIP and read back a guest file after
saving and reopening the floppy. To reopen a changed floppy, choose it under
**Machines → 80386 → FreeDOS VGA (named 386 profile)**. The dedicated installer
entry checks for the original publisher bytes.
[Brickwright integration](https://github.com/CrispStrobe/brickwright/pull/2015)

## Hard disk installation

The installer can partition and format a blank 306 × 4 × 17 virtual ATA disk.
On bw-board's named 386 AT at
[`a233ca5`](https://github.com/CrispStrobe/bw-board/tree/a233ca5a6034610e56df6785d3145dc473ed8d50),
choose the default English and US keyboard options. After automatic
partitioning, boot the floppy again and choose drive C:, format it, and
confirm installation. The installer reports
`C: - WRITE FAILURE`. The drive contains the formatted FAT12 volume and a
zero-byte `KERNEL.SYS` at this point.

A copy of the 58,923-byte `KERNEL.SYS` from the floppy reproduces the failure.
EDR-DOS issues INT 13h AH=03h for 115 sectors. The old board pin returns
carry set with AX=0C01h after one sector. Bochs checks write readiness
immediately between sectors, and the old ATA model is still busy then.
[Bochs 2.7 BIOS source](https://github.com/bochs-emu/Bochs/blob/REL_2_7_FINAL/bochs/bios/rombios.c)

[bw-board #816](https://github.com/CrispStrobe/bw-board/pull/816) makes the
named profile ready between write sectors and preserves its scheduled read
timing. The Brickwright board pin
[`7ae919f`](https://github.com/CrispStrobe/bw-board/tree/7ae919fdd9c88901617d0379bb537152154868de)
includes the fix. With the fix, the native installer script partitions its
own blank 10 MiB image, runs both installation stages, and saves it after a
fresh AT reaches SvarDOS. The local qualification run took about 885
seconds under host contention, including the final boot to `C:\\>`. The
installed HDD proof then found `PKG.EXE` and read back a guest-written file
after another fresh boot. The current Brickwright named 386 AT also booted
the resulting local HDD to the C: prompt and found the installed
`C:\SVARDOS\PKG.EXE`.

```sh
projects/svardos/fetch.sh
BW_BOARD_DIR=/path/to/bw-board node projects/svardos/install.mjs svardos.img
BW_BOARD_DIR=/path/to/bw-board node projects/svardos/proof.mjs svardos.img
```

## Prepare a disk with QEMU

QEMU 11.0.2 with SeaBIOS also completed both installation stages. This
route is available with older Brickwright builds.

To prepare a local boot disk, start in a new scratch directory with the
extracted floppy and create a blank 10 MiB HDD:

```sh
qemu-img create -f raw svardos.img 10653696
svar_qemu() {
  qemu-system-i386 -M pc -cpu 486 -m 8 \
    -drive file=svardos.img,if=none,id=disk,format=raw \
    -device ide-hd,drive=disk,cyls=306,heads=4,secs=17,bios-chs-trans=none "$@"
}
svar_qemu -boot order=ac \
  -drive file=svdos-1.44M-disk-1.img,if=floppy,format=raw,readonly=on
```

Let the installer reboot with the floppy after partitioning. At the prompt
to remove the installation disk, quit QEMU and start it again using
`svar_qemu -boot order=c`. Wait for the package installation to finish and
then quit QEMU. Select the resulting `svardos.img` under **HDD** in
Brickwright's **FreeDOS VGA (named 386 profile)** and boot with the floppy
field empty.

The board proof can also check a locally prepared HDD. It boots the disk,
checks for the installed `PKG.EXE`, then creates and reopens a guest file.

```sh
BW_BOARD_DIR=/path/to/bw-board node projects/svardos/proof.mjs /path/to/svardos.img
```

## Media and licensing

The project retains the publisher ZIP and floppy SHA-256 digests in its
[manifest](brickwright-media.json). The publisher serves the dated ZIP
over HTTP. The fetch verifies the fixed archive hash before use, and the
proof separately verifies the extracted floppy. SvarDOS's MIT license
covers its own files. Bundled packages carry their own terms, so Media Lab
keeps the full installer as a publisher download.
The installer packages' embedded `APPINFO` records list FDISK 1.4.4 under
GPLv2 and HIMEMX 3.34 under the Artistic License. Several records lack a
`Copying-Policy` field and need review against their accompanying source
and notices.

- [SvarDOS stable release and licensing](http://svardos.org/)
- [Publisher's 1.44 MB installer ZIP](http://svardos.org/download/20250427/svardos-20250427-floppy-1.44M.zip)
- [EDR-DOS 20250427 release](https://github.com/SvarDOS/edrdos/releases/tag/v20250427)
- [SvarCOM 2025.1 license record](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/html/en/util/svarcom/20250517.5/index.html)
