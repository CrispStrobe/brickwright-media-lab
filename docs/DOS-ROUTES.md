# DOS candidates and execution paths

Media Lab already has a real FreeDOS boot path and Brickwright already has a
DOS service runner for selected COM and MZ programs. A booted DOS tests the
guest kernel, BIOS, and disk. A host runner tests the DOS calls it implements.
Use the same small programs for comparison and report the behavior on each
route. [Current machine matrix](MATRIX.md)

| Candidate | License evidence | Current result | Next qualification |
| --- | --- | --- | --- |
| EDR-DOS and SvarDOS | EDR-DOS cites the 2022 DRDOS, Inc. grant for CP/M derivatives. The minimal image includes FreeDOS SYS under GPL-2.0-or-later. SvarDOS packages have their own terms. | The EDR-DOS floppy works on PC/XT and 386 AT. The [SvarDOS stable 20250427 installer](../projects/svardos/README.md) reaches SvarCOM on the 386 AT and reopens a guest-written floppy file after a fresh boot. | The SvarDOS installer formats the HDD but reports `C: - WRITE FAILURE` on the named AT. Trace this before qualifying native installation and review package notices before distribution. |
| PDOS/86 and PDOS/386 | PDOS/86 source and disk notices use public-domain or CC0 terms. The 32-bit publisher disk keeps its component-specific terms. | PDOS/86 is already in Machines for 8086 and 80386 AT. The [32-bit disk](../projects/pdos386/README.md) reaches PCOMM on QEMU and bw-board. bw-board reopens an exported disk in a fresh AT and reads the guest-written file. | Qualify the installed Controller workflow and review a distributable 32-bit disk. |
| Mainstream MS-DOS 4.00 | Microsoft and IBM's `v4.0` repository release is MIT. | [Mainstream source build](../projects/ms-dos-4.00/README.md) reaches `A>` and reads back a guest-written file after a fresh boot on the XT and the 1.44 MB AT profile. | Qualify installed-app launch. The separate Multitasking beta still reaches error 4560. |
| Takeda Toshiya's MS-DOS Player | The selected source README says GNU GPL version 2. It identifies CPU core and other upstream components with their own notices. | Candidate for Windows console tool testing. | Pin the Windows build and test a COM, an MZ with relocations, then one DPMI client on a named CPU build. Verify any native Linux/macOS port and its terms independently. |

## EDR-DOS and SvarDOS

The publisher's minimal EDR-DOS floppy is the first boot candidate. Its kernel
banner cites the 2022 grant and source revision. Original Caldera notices
remain in source files. Use the publisher's exact image for qualification.
The separately fetched 20250427 SvarDOS installer runs as a recovery
floppy on the AT. Review package-level terms before redistributing it.
[EDR-DOS release](https://github.com/SvarDOS/edrdos/releases/tag/v20260309)
[2022 grant](https://github.com/SvarDOS/edrdos/blob/579ab148df4d6af82752155137e0cad6a31b1a34/license.htm)
[FreeDOS SYS source notice](https://github.com/FDOS/kernel/blob/c0127001908405d30d90f1755ad10c1b59ea8c90/sys/sys.c#L14)
[Boot and persistence proof](../projects/edr-dos/README.md)
[SvarDOS recovery floppy and installation evidence](../projects/svardos/README.md)

## PDOS

PDOS/86 is the existing educational and compatibility baseline. Its publisher's
360 KiB floppy has a README that calls it PDOS/386, so use the actual
kernel banner and source record to identify it. The upstream 32-bit download
contains a 488,743,936-byte `pdos.vhd`. The publisher updates its unversioned
ZIP URL. The reviewed download had SHA-256
`46da1f8083d9dc1951011832a3fa471c675dba0b93c853707a8fdcd2c0e2f7db`.
[PDOS/86 launch and verification](../projects/pdos86/README.md)
[PDOS upstream downloads](https://www.pdos.org/)
[PDOS/386 archive](https://www.pdos.org/pdos.zip)

QEMU 11.0.2 with a 486 CPU, 16 MiB RAM and the fixed VHD on IDE reached
PCOMM and executed `echo pdos386`. The bw-board 4 MiB functional AT also
boots the disk and executes PCOMM commands. The previous 15-million-step
run stopped while the loader was still reading kernel sectors. The repeatable
proof budgets 90 million steps and reports ATA progress. It reached the
interactive prompt after about 58 million steps and read the guest-written
file after booting the saved HDD in a fresh machine. [PDOS/386 preparation and proof](../projects/pdos386/README.md)

## Microsoft MS-DOS 4.00

Media Lab builds the mainstream source at the pinned Microsoft revision
and packages a minimal boot floppy. The CLI proof checks the version, shell,
commands and file persistence. The `v4.0-ozzie` Multitasking beta retains
its separate boot result. [Mainstream build and proof](../projects/ms-dos-4.00/README.md)
[MIT grant](https://github.com/microsoft/MS-DOS/blob/2d04cacc5322951f187bb17e017c12920ac8ebe2/v4.0/LICENSE)
[Existing beta evidence](../projects/ms-dos/README.md)

## MS-DOS Player

Use it first as a Windows CLI comparison runner for compiler and assembler
fixtures. Its upstream README describes direct access to Windows files and
environment variables and the ability to run Win32 or Win64 child processes.
A comparison run should use a disposable directory and a known environment.
The project targets character-mode tools. DPMI coverage needs execution of
the selected protected-mode workload with a verified exit and output.
[Author's project](https://takeda-toshiya.my.coocan.jp/msdos/)
[Pinned source README](https://github.com/roytam1/msdos-player/blob/154a7fc181c23f89c99d61e0fcb2d95ed4157ad6/readme.txt)
[Pinned Windows build recipe](https://github.com/roytam1/msdos-player/blob/154a7fc181c23f89c99d61e0fcb2d95ed4157ad6/Makefile)
