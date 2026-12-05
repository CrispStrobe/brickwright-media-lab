# Candidates ledger

Software, firmware and media evaluated for BrickWright, with the **license
basis**, **execution target**, **recorded result** and **next proof** kept
separate. Learning goals and proposed experiments live in
[`LEARNING-EXPERIENCES.md`](LEARNING-EXPERIENCES.md); commands and supported
loading paths live in [`RUNNING.md`](RUNNING.md).

## Reading the ledger

- **Proven** names a particular result on a particular runner. A banner, menu,
  shell, compiler output and completed program are different results.
- **Staged** means a project directory, manifest or fetch recipe exists. It
  does not establish guest execution, an installed GUI journey, or complete
  component review of a selected binary.
- **Candidate** means a proposed integration, even when upstream runs on the
  same CPU family. Its board, memory map, devices and ABI still have to match.
- **Blocked / deferred** names a constraint for the stated target; it is not
  a rejection of every port of that project.

License entries identify recorded upstream terms. Project READMEs and copied
license files carry artifact-specific provenance; unpackaged candidates still
need a pinned source/artifact and review of any bundled runtime or data. A
source license and permission to bundle every component of a prebuilt binary
are separate questions. Older unpackaged entries whose grants are not yet
established are marked explicitly.

**Host compiler**, **guest compiler** and **guest output** are separate
capabilities. The `i8086` machine name alone is not an ISA guarantee: several
portable-C interpreter builds below use its **80186 variant**.

### Firmware and machine profiles

The 8086/XT path uses the project's clean-room `buildBios`. The experimental
`i80386` AT also has a working free-firmware path using the vendored **LGPL
Bochs legacy BIOS and VGABios**. FreeDOS, Minix 2.0.4 and the MS-DOS banner do
not require a proprietary ROM. SeaBIOS is a separate integration candidate.

Name any extended x86 profile explicitly. The accepted stock xv6 x86 result
uses **CR4/PSE and APIC/IOAPIC extensions**; it is not proof of operation on an
unextended original 80386. See the
[board user paths](https://github.com/CrispStrobe/bw-board/blob/master/docs/X86-USER-PATHS.md)
and [xv6 profile notes](https://github.com/CrispStrobe/bw-board/blob/master/docs/XV6-STOCK.md).

## Operating systems

| OS | License basis | Target / path | Recorded state | Next proof or remaining gate |
|---|---|---|---|---|
| **[UNIX V7](../projects/pdp11-unix-v7/README.md)** | [Caldera Ancient UNIX license](../projects/pdp11-unix-v7/AncientUnix.pdf) | PDP-11 in Open SIMH, original 10 MiB RL02 image | **Packaged:** the SIMH ZIP, disk and notice are checked. Brickwright's Code route boots a fresh disk copy for ACK C, Pascal, Modula-2 and BASIC. | The [consent-gated download](https://github.com/CrispStrobe/brickwright/pull/2085) is under app qualification. A general interactive shell and saved-disk workflow remain open. |
| **[ELKS 0.9.2](../projects/elks/README.md)** | GPL-2.0; ELKS BASIC MIT | 8086/XT, booted floppy | **Proven, packaged:** interactive shell, keyboard input and BASIC save/load on FAT12, including a fresh boot of the edited disk | The Brickwright ELKS BASIC lesson opens the listing in BAS and reopens saved guest disks |
| **[Minix 1.7.5](../projects/minix-1.7/README.md)** | BSD-3-Clause | 8086/XT with 640 KiB, unmodified publisher floppy | **Proven:** floppy-root boot, XT date entry, interactive shell and guest file readback after reopening the saved floppy | The original raw floppy and its license are published with the [import manifest](../projects/minix-1.7/brickwright-media.json). Brickwright Machines downloads the verified floppy and also accepts the original local file. |
| **[Minix 2.0.4](../projects/minix-2.0/README.md)** | BSD-3-Clause | Free-firmware `i80386` AT, 16-bit protected-mode guest | **Floppy packaged.** The [publisher HDD](../projects/minix-2.0-native-cc/README.md) runs native C, recovers from malformed source in one boot, and supports orderly Controller save and reopen. The Brickwright CLI rebuilds an edited program on the reopened disk. | Review the exact ACKPACK build and component terms before redistribution. |
| **FreeDOS 1.4** | Mixed distribution; [kernel GPL-2.0-or-later](https://github.com/FDOS/kernel/blob/master/kernel/main.c); [FreeCOM GPLv2](https://github.com/FDOS/freecom/blob/master/license), selected component grants still to check | PC/XT with CGA and free-firmware 386 AT with VGA | **Proven, packaged:** the [minimal boot floppies](../projects/dos-guest-media/README.md) have Machines import manifests and ship with the kernel and FreeCOM sources. Both run shell commands and reopen a guest-written file. | Additional utilities need their own artifact reviews. |
| **[Mainstream MS-DOS 4.00](../projects/ms-dos-4.00/README.md)** | MIT Microsoft/IBM source release | 8086 PC/XT (360 KiB) and 80386 AT (1.44 MB) | **Proven, packaged:** both profiles reach `A>`, run commands and reopen a guest-written file. The AT manifest imports the named board profile and its Controller screen. | The built-in Machines entries are on Brickwright main and passed headless download, boot, input, video and floppy reopen checks. Installed desktop qualification remains open. The [Multitasking beta](../projects/ms-dos/README.md) remains separate. |
| **PDOS/86** | CC0 / public domain per upstream source and disk notices | 8086 PC/XT and 80386 AT | **Brickwright:** pinned 360 KiB floppy boots to PCOMM. `DIR` and `TYPE` on XT; `COPY` and read-back on AT with RTC. | Track `VER` compatibility on XT. See the [launch recipe](../projects/pdos86/README.md). |
| **[PDOS/386](../projects/pdos386/README.md)** | Public-domain kernel. The full publisher disk contains separately licensed tools. | Functional 386 AT, local raw HDD prepared from the fixed VHD | **Proven:** boots to PCOMM on the 4 MiB profile and reads a guest-created file after exporting the HDD and booting it in a fresh AT. | The rendered local Machines picker reached PCOMM with Controller video and keyboard commands in a headless check. Installed desktop qualification and review of a distributable disk remain open. |
| **[OpenGEM / FreeGEM](../projects/opengem/README.md)** | GPL-2.0-or-later | DOS host, graphics framebuffer and mouse | **Proven, packaged:** 640 × 480 desktop and mouse-operated guest menu in Brickwright Controller | Qualify the optional applications and alternate drivers separately |
| **[CP/M-80 2.2](../projects/cpm-software/README.md)** | DRI grant reaffirmed 2022; [board provenance](https://github.com/CrispStrobe/bw-board/blob/master/roms/cpm/PROVENANCE) | Z80; real CCP+BDOS and Brickwright's RAM-disk BIOS | **Proven:** the [workbench import](../projects/cpm-software/workbench.brickwright-media.json) mounts two original programs and a text file. The CLI runs both from one prompt and verifies `DIR`, `TYPE`, `REN` and `ERA`. | Add a built-in Machines entry and qualify its Controller session. The standalone `.COM` launcher remains available. |
| **CP/M 3 / CP/M Plus** | Same recorded DRI grant; select exact distribution | Z80 with banked RAM and appropriate BIOS | **Candidate:** CP/M-2.2-compatible calls do not establish CP/M 3 support | Qualify banking, boot and CP/M-3-only calls such as date/time and filename parsing |
| **Z-System: ZCPR3 + ZSDOS/ZDDOS** | Mixed; ZSDOS freeware-with-registration requires exact review | Z80 system replacement | **Deferred:** not an ordinary transient `.COM` | Resolve terms and boot the actual system; the BDOS shim is not a substitute |
| **[CP/Mish](https://github.com/davidgiven/cpmish)** | Component-specific permissive terms; selected release still to review | Z80, machine-specific boot images | **Candidate:** source of programs/toolchains, not a blanket proven corpus | Extract/qualify selected programs or port the image's BIOS/devices; Kaypro/Nabu images are not generic Z80 images |
| **[CP/M-65 on KIM-1](../projects/kim1-cpm65/README.md)** | CP/M-65 BSD-2-Clause; release utilities have their own terms | Expanded KIM-1 RAM with SPI SD, Corsham DSK or K-1013 IMD | **Proven, packaged:** three disk paths boot. The minimal SPI, Corsham and K-1013 archives include the boot code, system files and HELLO.ASM for direct download | Raw disk export and guest file readback passed after fresh boot on all three drives. All three development ZIPs add native BEDIT and ASM, proven with edited source and a fresh boot of the saved executable in the CLI. The CLI can stage editor text directly on a guest disk. Brickwright download and Code tab integration remain open. This 6502 ABI does not run CP/M-80 `.COM`s |
| **[Linux + BusyBox](../projects/riscv32-linux/README.md)** | Linux/BusyBox GPL-2.0-only; glibc LGPL-2.1-or-later | RV32IMAC, Sv32, M/S/U, CLINT/PLIC, 16550A and SBI; 64 MiB | **Proven, packaged:** Linux 6.1.188 shell, UART commands, cold boot and snapshot equivalence | File-pipeline, FIFO and process exit-status lessons run through UART from both cold boot and the shell snapshot. |
| **[xv6 x86](../projects/xv6-x86/README.md)** | MIT; [upstream](https://github.com/mit-pdos/xv6-public) | Extended x86 AT with PSE/APIC/IOAPIC and free Bochs firmware | **Media Lab CLI:** reviewed 4 MiB boot and filesystem disks with SHA-256, pinned source build and a hard-link readback in the guest shell. A separately built editable C program sends a byte through a pipe and reaps its child. The [bw-board profile notes](https://github.com/CrispStrobe/bw-board/blob/master/docs/XV6-STOCK.md) record the full upstream `usertests` on a separate large-memory profile. | The [published manifest](../projects/xv6-x86/brickwright-media.json) describes both disks. CLI and rendered [Machines and Controller](https://github.com/CrispStrobe/brickwright/pull/1989) probes verify filesystem save and reopen. Hosted app qualification is pending. |
| **[xv6 RISC-V](https://github.com/mit-pdos/xv6-riscv)** | MIT | Upstream RV64; lab software core RV32 | **Candidate:** distinct from accepted x86 xv6 | Select/review an RV32 port or add an explicit RV64 machine; RV32 Linux boot does not make upstream RV64 xv6 compatible |
| **[FreeRTOS](https://github.com/FreeRTOS/FreeRTOS-Kernel)** | [MIT](https://github.com/FreeRTOS/FreeRTOS-Kernel/blob/main/LICENSE.md) | RV32 with configured tick/interrupt source | **Candidate:** upstream [RISC-V port](https://github.com/FreeRTOS/FreeRTOS-Kernel/blob/main/portable/GCC/RISC-V/readme.txt); no media-lab runtime proof here | Match port to existing timer/traps/UART; prove two scheduled tasks and a bounded queue/mutex experiment |
| **[MikeOS 4.7](../projects/mikeos-at/README.md)** | BSD-3-Clause, release notice and checksums recorded | **Verified:** 80386 AT with the bundled BIOS, VGA and 1.44 MB floppy | Boot the reviewed minimal Media Lab floppy directly from Machines or select the publisher’s ZIP or extracted floppy. Check a file in the CLI and run the 320 × 200 LINES demo. | Controller verified VGA, keyboard, full screen, reboot and an exported floppy with a guest-created file. The separate BASIC entry opens editable source in Code and runs it inside MikeOS. |
| **CP/M-86** | Historical DR grant; exact terms not established here | 8086 | **Deferred:** no CP/M-86 BDOS services | Resolve artifact license and choose booted OS or `INT E0h` service integration |
| **COHERENT 3.2** | Historical free-distribution grant; exact terms not established here | 286-class AT | **Deferred:** no qualified image/profile | Review exact grant and board/devices; CPU tier alone does not establish bootability |
| **os8088** | MIT project; bundled MS Word material needs separate review | 8086, graphics | **Deferred:** display and distribution-content gates | Select a clean artifact and prove rendered output |
| **[EDR-DOS](../projects/edr-dos/README.md)** | DRDOS, Inc. grant for CP/M derivatives and GPL-2.0-or-later FreeDOS SYS | PC/XT and free-firmware 386 AT | **Proven:** the prepared publisher EDR-DOS 20260309 floppy boots from Brickwright’s local-media path on both machines, runs commands and preserves a guest file across fresh boot | [Catalog entries for XT and AT](https://github.com/CrispStrobe/brickwright/commit/c69380236e8bd389438b6d99ce34e31fc91c5f2c) are on Brickwright main. Rendered boot and disk reopen passed on both machines. The native downloader verified the publisher ZIP. Installed WebView and DPMI qualification remain open. See [DOS routes](DOS-ROUTES.md). |
| **[SvarDOS 20250427](../projects/svardos/README.md)** | SvarDOS MIT files with component-specific terms | Free-firmware 386 AT and publisher 1.44 MB installer floppy | **Proven:** recovery floppy, QEMU-prepared HDD and native 10 MiB installation on the corrected named profile | The app pin includes the ATA fix. [The Machines entry](https://github.com/CrispStrobe/brickwright/pull/2015) accepts the publisher ZIP directly. Review component notices before redistribution. |
| **Minix 3 / KolibriOS / MenuetOS** | Project/variant-specific BSD/GPL or other terms | Later x86, release-dependent | **Deferred:** outside qualified combinations | Evaluate exact ISA, board, memory and license independently; do not infer support from another extended x86 result |
| **[FUZIX, 8086 target](https://github.com/EtchedPixels/FUZIX/blob/master/STATUS.md)** | GPL-2.0 main tree, LGPL libraries, application-specific terms | 8086 | **Blocked:** upstream IBMPC port remains early sketches | Keep separate from functioning ports on other architectures |
| **[FUZIX, Z80 / other 8-bit targets](https://github.com/EtchedPixels/FUZIX)** | [Mixed free components](https://github.com/EtchedPixels/FUZIX/blob/master/LICENCE) | Specific banked-memory boards | **Deferred candidate:** upstream working targets, but Z80 compiler transition warning; CP/M22 target experimental | Pin target/toolchain and implement its memory/devices; not a drop-in CP/M-shim program |
| **Snowdrop OS** | Informal “no restrictions” grant in prior evaluation | 8086 | **Deferred:** exact license/artifact review | Establish grant, pin image and qualify hardware profile |

The [RISC-V OS matrix](RISCV-OS-MATRIX.md) separates the implemented emulator
from the upstream-port and FPGA research. The
[packaged Linux proof](../projects/riscv32-linux/README.md) is the current
emulated-machine baseline; Tang Nano FPGA acceptance remains separate.

[DOS routes](DOS-ROUTES.md) records the distinction between the bootable DOS
candidates and MS-DOS Player, a GPLv2 Windows host runner candidate.

## Languages: what runs in the guest today

| Tool / project | License basis | Host and guest distinction | Recorded state | Next learning or runtime proof |
|---|---|---|---|---|
| **[F83](../projects/f83/README.md)** | Public domain | Guest Forth on 8086 DOS service | **Proven, packaged:** banner and interpreter | Define a word, inspect stack effects and save/reload |
| **[VolksForth](../projects/volksforth/README.md)** | BSD-2-Clause | Guest Forth on 8086 DOS service | **Proven, packaged:** banner and `ok` | Compare the same algorithm across Forths/CPUs |
| **[zForth DOS](../projects/forth-dos/README.md)** | MIT interpreter plus recorded runtime terms | `i8086` DOS service; documented run uses **80186 variant** | **Proven, packaged:** file-driven Forth and `pin!` / `pin@` bridge | Reuse GPIO sample; distinguish float cells from CP/M build |
| **[zForth CP/M](../projects/forth-cpm/README.md)** | MIT; project startup BSD-2-Clause | Guest Z80 interpreter, host SDCC build | **Proven, packaged:** boots CP/M 2.2 with real CCP/BDOS and disk BIOS, runs and edits a shared DOS/CP/M fixture, checks missing-file recovery | The [Z80 Code profile](https://github.com/CrispStrobe/brickwright/pull/2067) runs the worksheet in Controller. The shared proof records integer division on CP/M and floating-point division on DOS. |
| **[Small-C 2.5](../projects/small-c/README.md)** | Public domain | Compiler itself on 8086 DOS service | **Proven, packaged:** compile, assemble, link and run | Expand coverage of the Small-C dialect and runtime library |
| **[ACK](../projects/ack/README.md)** | BSD-3-Clause | **Host cross-compiler** emits guest 8086 `.COM`; native Minix compiler separate | **Proven, packaged:** Pascal/C/Modula-2 output runs on DOS service | Preserve recorded Pascal output-close warning; see the [native Minix qualification](../projects/minix-2.0-native-cc/README.md) for the guest compiler |
| **[uBASIC DOS](../projects/ubasic-dos/README.md)** | BSD-3-Clause; permissive runtime recorded locally | Guest interpreter on **80186 variant** | **Proven, packaged:** mounted BASIC source executes | Reuse for BASIC-versus-C experiment; no new BASIC port needed |
| **[fe Lisp DOS](../projects/fe-dos/README.md)** | MIT; project/runtime terms recorded locally | Guest interpreter on **80186 variant**, medium model | **Proven, packaged:** arithmetic, factorial and Fibonacci | Expose closures, allocation and fixed-pool garbage collection |
| **[partcl DOS](../projects/tcl-dos/README.md)** | MIT; project/runtime terms recorded locally | Guest interpreter on **80186 variant**, small model | **Proven, packaged:** command substitution and recursive procedures | Compare evaluation models on the same task |
| **ELKS BASIC** | MIT | Interpreter inside booted ELKS | **Proven:** interactive programs, FAT12 SAVE and LOAD, fresh boot and rerun | The ELKS BASIC Machines row supports BAS edits, interactive Controller input and saved-floppy reopen |
| **[Microsoft BASIC 6502](../projects/ms-basic-6502/README.md)** | MIT source and ca65 port | Guest ROM on Eater 6502, W65C51 ACIA at `$5000` | **Proven, packaged:** prompt, arithmetic/stored loop; reproducible ROM | Connect memory/I/O experiments to existing interpreter |
| **[BBC BASIC Z80](../projects/bbc-basic-z80/README.md)** | Zlib | Z80 with CP/M 2.2 and TMS9918A, or standalone BDOS console | **Proven:** the guest lists the disk and displays both arithmetic results on the 256 × 192 raster. The CLI saves an edited BASIC program, reboots from the exported disk and verifies its listing and output. | Wire saved-disk export and reopen into the Controller. |
| **[Tiny BASIC for KIM-1](../projects/kim1-tiny-basic/README.md)** | GPL-3.0-only, built from Corsham Technologies source with three replacement routines and corresponding source included | KIM-1 with RAM from $0200 through $13FF, Brickwright monitor and TTY | **Proven, packaged:** prompt, signed arithmetic, numbered program entry, LIST and RUN | The CLI saves the guest listing to a host file and reloads it through serial on a fresh machine. Native disk commands remain open. |
| **[PicoBB RP2040](../projects/picobb-rp2040/README.md)** | Zlib; littlefs/Pico SDK BSD-3-Clause and runtime notices | Guest Cortex-M0+ firmware, UART0/core0 | **Proven, packaged:** prompt/programs, formatted LittleFS, and fresh-boot recovery after completed saves and sampled interrupted replacements | Preserve `SOUND=NONE` and UART-only configuration. Browser storage/export and hardware dirty power cuts remain open. |
| **[Tali Forth 2](../projects/tali-forth-65c02/README.md)** | Pinned upstream public-domain grant; original integration also dedicated to the public domain | **65C02**, 32 KiB ROM, ACIA `$5000`; dictionary RAM below reserved framebuffer `$3000` | **Proven, packaged:** console definitions/redefinition, variables, 2 KiB framebuffer stores, VIA output and fresh-machine isolation; reproducible ROM and interactive/script CLI | The recovery worksheet and proof check stack underflow, an aborted definition, and dictionary rollback. Persistent storage remains open. |
| **[ALICE Pascal](../projects/alice-pascal/README.md)** | [Perl Artistic Licence grant (Artistic-1.0)](https://github.com/DosWorld/alicepascal/blob/master/README.MD); selected source/binary provenance in project README | Guest IDE on booted FreeDOS/free AT; DOS 3+ PSP overlay path | **Proven, packaged:** run the demo, save, export and reopen the guest floppy in Controller | Export individual Pascal files directly |

## Language and runtime additions

These are candidates to package and prove, not newly supported runtimes. See
[`LEARNING-EXPERIENCES.md`](LEARNING-EXPERIENCES.md) for the lesson designs.

| Candidate | License / source | Intended target | Why add it | Admission and runtime gate |
|---|---|---|---|---|
| **Cowgol** | [BSD-2-Clause](https://github.com/davidgiven/cowgol/blob/master/COPYING); [upstream](https://github.com/davidgiven/cowgol) | Guest Z80 CP/M compiler, host bootstrap tools | Edit/compile/run entirely inside the small computer | Pin compiler/tool set, fit memory/disk, compile changed source and run output. Upstream support is not local proof; compiler self-rebuild is a further milestone |
| **[Cowgol BBC Tube compiler disk](../projects/cowgol-bbc-tube/README.md)** | BSD-2-Clause and Lemon notices | BBC Tube 6502, DFS disk | Supplier replay compiled Mandelbrot in three guest stages, assembled it with host tools and matched 2,440 output bytes | Media Lab verifies the pinned disk, receipt and eight DFS members. Brickwright runtime replay, guest-native assembly and physical autoboot remain open |
| **uLisp ARM** | [MIT](https://github.com/technoblogy/ulisp-arm/blob/master/LICENSE); [RP2040 support](https://github.com/technoblogy/ulisp-arm/blob/master/README.md) | RP2040 single-core UART console | Redefine functions while controlling visible peripherals | Adapt UART0, avoid unsupported core/device assumptions, prove prompt and GPIO. Arduino USB `Serial` is not UART0 |
| **MicroLua** | [MIT](https://github.com/MicroLua/MicroLua/blob/main/LICENSE.txt); [upstream](https://github.com/MicroLua/MicroLua) | RP2040, first one core | Cooperative coroutines with visible scheduling effects | Qualify one-core build/UART/timers/GPIO; show yielding and blocking tasks. Second core is separate |
| **Berkeley Logo 3.6** | GPL-2.0-or-later interpreter; separately licensed compiler runtime | **Brickwright:** XT-compatible `BL.EXE` from the publisher’s DOS release | Editable Logo in Code and 640×200 CGA turtle graphics in Controller | [Launch recipe](../projects/berkeley-logo-dos/README.md). Extended-memory executable, editor and full library still open. |
| **[GW-BASIC](../projects/gwbasic-dos/README.md)** | MIT source and rebuilt DOS executable with Microsoft notices. FreeDOS boot components carry their GPL terms. | 8086 PC/XT, booted FreeDOS, CGA text and XT keyboard | **Packaged:** checksum-pinned floppy with its own manifest and editable numbered BASIC sample | The guest boots, accepts a keyboard edit, recalculates the result and writes it to FAT12. Serial I/O is stubbed. |
| **[DeSmet C / DCC for ELKS](../projects/elks-desmet-c/README.md)** | ELKS GPL-2.0 and compiler tools GPL-2.0-or-later. Qualification fetches original publisher media. | Native compiler inside ELKS on PC/XT | **Qualified:** compile and run `42`, rebuild edited C to `48`, reject invalid C and check the stale executable is removed | Rebuild the compiler from pinned source, qualify its standard library, and connect Code and Controller |
| **GCC-IA16** | [GPL-3.0-or-later compiler](https://github.com/tkchia/gcc-ia16/blob/gcc-6_3_0-ia16-tkchia/gcc/gcc.c); [libgcc GPL-3.0-or-later WITH GCC-exception-3.1](https://github.com/tkchia/gcc-ia16/blob/gcc-6_3_0-ia16-tkchia/libgcc/libgcc2.c); libc/toolchain components separate | Host cross-compiler for 8086/186/286 | Already supports guest builds | Record generated ISA/runtime per artifact; compiler itself is not 8086-native |
| **SmallerC** | [BSD-2-Clause](https://github.com/alexfru/SmallerC/blob/master/license.txt); selected binary/runtime dependencies separate | Host or 386 DOS compiler; emits 8086 output | Inspectable compilation path | Distinguish compiler host requirement from output target; prove DOS runtime |
| **Open Watcom 1.9 / V2** | [Sybase Open Watcom Public License 1.0](https://github.com/open-watcom/open-watcom-v2/blob/master/license.txt) (Watcom-1.0); component/runtime terms and policy fit to review | 386 DOS/host, target-dependent | C/C++/Fortran and historical tooling | Review compiler/runtime terms and prove a build/run cycle |
| **DJGPP** | GCC/binutils GPL terms by selected version; DJ runtime/library [COPYING.DJ exceptions](https://www.delorie.com/djgpp/dl/ofc/simtel/v2/copying.dj), BSD components and DPMI-host terms separate | 386 DOS with DPMI | GCC inside simulated PC | Accepted [finite DPMI client result](https://github.com/CrispStrobe/bw-board/blob/master/docs/I80386-DPMI-HIGHMEM-AT-RESULTS.md) is not broad DJGPP compatibility; qualify compiler/files/output program |
| **Free Pascal** | [GPL-2.0-or-later compiler](https://github.com/fpc/FPCSource/blob/main/compiler/pp.pas); RTL/packages under [modified LGPL with linking exception](https://github.com/fpc/FPCSource/blob/main/rtl/COPYING.FPC), component/version-dependent | i8086 cross target; 386 `go32v2` host candidate | Pascal across native/cross paths | Prove selected compiler-host/runtime; i8086 output does not make compiler 8086-native |
| **Paterson listings** | MIT | Historical source/reference | Source archaeology | Keep as reference until a reproducible executable exists |

## Games, media and storage experiments

| Item | License basis | Target / state | Learning opportunity | Remaining gate |
|---|---|---|---|---|
| **[CHIP-8 Pulse Panel](../projects/chip8-octo/README.md)** | Original fixture, Octo, and C-Octo are MIT | Base CHIP-8 ROM at `0x200`; standalone Octo or host C-Octo | **Proven and packaged:** the [offline HTML player](../projects/chip8-octo/pulse-panel.html) reproduces from pinned sources. Two compilers agree on the original and edited ROMs, and the runtime proof checks the framebuffer, keypad, XOR, timers, and reset. | First-class Machines/Controller path, a physical guest interpreter, and separately reviewed ROMs and extended profiles remain open. |
| **[Relay Room](../projects/punyinform-zmachine/README.md)** | MIT story and PunyInform 6.8. Inform 6.44 Artistic-2.0 option and Frotz 2.55 GPL-2.0-or-later are host tools. | **Proven and packaged:** Z-machine v5 story built from pinned source and replayed in terminal Frotz. | Inspect the lamp and inventory, save each puzzle state, and restore both in fresh processes. Change the lamp colour and rebuild. | The FreeDOS PC/XT CLI proof prepares a local boot floppy, plays the story, and restores a Quetzal save after a fresh boot. The rendered app passed the same save and restore. The pinned DOS binary contains a Borland runtime marker and remains a publisher ZIP supplied locally. A downloadable replacement needs reviewed runtime and font provenance. Code integration remains open. |
| **littlefs laboratory** | [BSD-3-Clause](https://github.com/littlefs-project/littlefs/blob/master/LICENSE.md) | [PicoBB](../projects/picobb-rp2040/README.md) and [PiccoloBASIC](../projects/piccolobasic-rp2040/README.md) recover both files at sampled byte-write cut points during a replacement. | Observe file updates and boot fresh from retained flash | Qualify real flash during power loss. |
| **[Freedoom + FastDoom](../projects/freedoom-fastdoom/README.md)** | Data BSD-3-Clause; engine source GPL-2.0; **prebuilt component review pending** | **Staged:** the release engine loads the Phase 1 WAD and reaches texture initialization on a 386 FreeDOS guest | Later rendering/performance/game-modification lesson | Review exact extender/runtime/libraries/source/notices; then prove menu/game/input/exit. Fetchability is not a reviewed runnable bundle |
| **Freedoom alone** | BSD-3-Clause | Data, not executable | Inspect maps/assets with qualified engine | Requires an engine; does not independently establish runtime |
| **Sopwith Author’s Edition** | GPL-2.0-or-later source. The original DOS executable includes a Microsoft runtime. | **Brickwright:** 8086 with verified user-supplied DOS archive | Novice flight, keyboard, and 320×200 CGA in Controller | [Launch recipe](../projects/sopwith-dos/README.md). Serial multiplayer remains open. |
| **Sudoku86 1.0.3** | BSD-2-Clause game; GPL-2.0-or-later CuteMouse | **Brickwright:** 80386 AT, FreeDOS, VGA 320×200, PS/2 mouse | 16-bit DOS game with an interactive puzzle and writable floppy | Original game ZIP supplied by the user. Media Lab supplies boot media and CuteMouse. See the [pinned release and launch recipe](../projects/sudoku86/README.md). |
| **[Zmiy 0.85.2](../projects/zmiy/README.md)** | BSD-2-Clause in the released game source and manual | PC/XT 8086, FreeDOS, CGA and XT keyboard | **Packaged:** checksum-pinned release and boot media supplied locally | Continue with the separate Sudoku86 and Sopwith workloads |
| **[sudoku86 1.0.3](https://sudoku86.sourceforge.net/)** | BSD-2-Clause in upstream [release source/readme](https://sourceforge.net/projects/sudoku86/files/v1.0.3/sudoku86.zip/download); selected compiler runtime and puzzle data remain component-specific | **Candidate:** 8086/8088, DOS 3+, CGA/MCGA/VGA, two-button mouse; upstream minimum 50 KiB free conventional RAM | Load an original puzzle; inspect constraint handling and save/restore state | Pin the executable/source/data; qualify mouse and graphics, then complete save/reload in a fresh session |
| **[Blinkenrocket](../projects/blinkenrocket-firmware/README.md)** | Component-specific: [core files](https://github.com/CrispStrobe/blinkenrocket-firmware/blob/minigame-as/src/main.cc) offer LGPL-3.0-only OR BSD-3-Clause; [Hamming](https://github.com/CrispStrobe/blinkenrocket-firmware/blob/minigame-as/src/Hamming/Hamming.c) Apache-2.0; selected fork/runtime inventory pending | **Proven, packaged:** ATtiny88/matrix boot glyph | Change glyph, scan order or refresh rate | Pin the selected fork and retain per-component notices; prove changed pattern/timing on intended simulation surface |
| **[Original 6502 animation](../projects/6502-animation/README.md)** | Original source, player, encoder and lesson MIT | **Proven, packaged:** ROM-resident frames on the Eater-style 100×64 framebuffer | Edit a sprite/frame, rebuild, inspect real guest frame captures and replay | Raw frames are the initial format; compression, SD streaming and installed-browser authoring remain extensions |
| **[Bad Apple](../projects/ben-eater-bad-apple/README.md) / [Steamboat Willie](../projects/steamboat-willie/README.md)** | Code, encoded data and source media have separate provenance; see projects | Existing Eater-6502 framebuffer/SD media path | Encode original animation; compare raw frames/deltas/compression under bandwidth budget | Use original or reviewed reusable source clip; retain terms and prove encoder-to-playback round trip |
| **[tron-0xf](../projects/tron-0xf/README.md)** | GPL reported by [project README](../projects/tron-0xf/README.md); exact upstream grant/version and selected tape provenance not verified | Existing ZX48 acceptance title | Follow input to game state and screen writes | Recover/pin the upstream source, exact grant and tape; record machine-ROM terms separately. Existing title acceptance is not arbitrary Spectrum ROM/game compatibility |
| **[x86 benchmarks](../projects/x86-benchmarks/README.md)** | Per-benchmark license/provenance | Packaged finite workloads/results; [Whetstone validation](../projects/x86-benchmarks/whetstone-validation/README.md) now selects and completes the qualified native 386 DOS route | Inspect software floating point and what benchmarks measure | Preserve profiles/inputs/result bounds; host wall time is not calibrated historical CPU speed; runtime provenance limits remain explicit |

## FreeDOS catalog additions

Reviewed **2026-11-28** against the [latest/unstable FreeDOS package
comparison](https://fd.lod.bz/repository/latest/html/sv/compare.html). These
additions remain **Candidate**: source availability and upstream hardware
requirements do not establish execution on a BrickWright runner. Each selected
artifact still needs its source/binary pin, component notices and an observable
local result.

The license column identifies the checked source grant or named release.
Compiler runtimes, linked libraries, fonts, books, examples and game data keep
their own terms. `-only` and `-or-later` are used where the grant establishes
that distinction; unresolved terms stay explicit instead of receiving a
blanket license from the package title.

Suggested delivery order: TinyASM/lDebug/uHex; one pixel editor with gifsicle;
TPASM and a selected DOjS bundle; then separate WDe/SQLite activities. Network
and audio results depend on the selected transport or synthesizer. The first
proof should include a learner change and its consequence, with saved-file
readback in a fresh machine where persistence is part of the activity.

### Programming and debugging

| Candidate | License / source | Intended target / state | Learning opportunity | Admission and runtime gate |
|---|---|---|---|---|
| **[TinyASM 2020-11-27a](../projects/tinyasm-xt/README.md)** | BSD-2-Clause for TinyASM, MIT for the original Brickwright sample. The user supplies the exact FreeDOS ZIP while the linked runtime remains separately scoped. | **Verified:** guest assembler on 8086 XT, FreeDOS 1.4, CGA | Open the sample or an uploaded source file in Code, edit it and assemble a COM with a listing | Assemble & Run, the green flag and the overflow action all use TinyASM. Controller exported source, listing and COM and reran the preserved COM after reboot. Invalid source produced no runnable COM. Its assembler dialect is a NASM subset. |
| **[lDebug r10](../projects/ldebug-r10/README.md)** | MIT, BSD-2-Clause or Fair for the authors’ contributions, with public-domain contributions and retained release notices | **Verified and hosted:** uncompressed real-mode debugger under FreeDOS on the 386 AT | Trace an original TinyASM program from Controller. Inspect and change AX to select the other branch. | Chromium verified the breakpoint, single-step, both branch results, and return to DOS in full screen. Media Lab hosts the [real-mode executable and notices](../projects/dos-guest-media/tools/README.md). The DPMI and standalone boot variants remain separate. |
| **[TPASM 1.12 (DOS)](../projects/tpasm-dos/README.md)** | GPL-2.0-only TPASM source. The original DOS ZIP supplies TPASM and CWSDPMI. The DJGPP development ZIP supplies its separately licensed software coprocessor. | **Verified:** 386 AT / FreeDOS host; KIM-1 / NMOS 6502 destination | Edit the immediate value in Code, assemble under DOS, export Intel HEX and load it into the KIM-1 | Chromium exported the edited HEX from the 386 and imported those bytes into the KIM-1, which stored $2B in RAM. Invalid source in QEMU produced a listing and no HEX. The pinned DOS release mishandles some plain 6502 operands. The lesson uses an indexed store. |
| **[DOjS 1.14.0 (DOS)](../projects/dojs-dos/README.md)** | MIT core, ISC MuJS and component-specific notices. Media Lab provides a [source-built VGA ZIP](../projects/dojs-dos/dojs-vga.zip) with three startup modules. | FreeDOS 1.4 on functional 386 AT, 320 × 240 Mode X with keyboard input | Edit the JavaScript sketch, move its square from Controller and download the frame | QEMU verified VGA, keyboard input and BMP export with the Media Lab build. The original user-supplied ZIP also has Chromium coverage for Controller output and floppy export. |

### Authoring, inspection, data and documentation

| Candidate | License / source | Intended target / state | Learning opportunity | Admission and runtime gate |
|---|---|---|---|---|
| **[uHex 1.0.4a](../projects/uhex/README.md)** | BSD-2-Clause for uHex. The exact COM is supplied by the user from the pinned FreeDOS ZIP while compiler-runtime review is open. | **Verified in Brickwright on PC/XT and 386 AT:** FreeDOS 1.4, CGA or VGA text, Controller keyboard | Edit the first byte of an original fixture, close the editor to flush the write, export the floppy and reopen it in a fresh session | The XT floppy BIOS now translates Alt-letter key combinations. The same edit and floppy readback passed on both profiles. |
| **[ImgEdit (DOS)](../projects/imgedit-dos/README.md)** | BSD-3-Clause ImgEdit and original bitmap. The original ImgEdit ZIP is supplied locally. Media Lab provides the FreeDOS boot floppy and CuteMouse with source and notices. | **Verified:** 386 AT, FreeDOS 1.4, 320 × 200 VGA and PS/2 mouse in Controller | Paint on a 24 × 24 bitmap, save it, and reopen the exported floppy | Chromium decoded the saved BMP and compared it to the starter. Exactly one pixel changed. The published executable was tested with the pinned mouse driver. |
| **[GrafX2 DOS 2.2](../projects/grafx2-dos/README.md)** | GPL-2.0-only GrafX2 core. The original locally selected archive retains its component notices. | **Verified:** functional 386 AT, FreeDOS 1.4, 320 × 200 VGA and PS/2 mouse in Controller | Paint an indexed tile, save it to the guest floppy, and reopen the BMP | Chromium selected a palette color, painted a pixel, and matched the exported BMP to the floppy. The release is an alpha port. Lua, other video modes and keyboard shortcuts remain separate checks. |
| **[gifsicle 1.92a DOS](../projects/gifsicle-dos/README.md)** | **GPL-2.0-only** for gifsicle source, with the DOS port and CWSDPMI notices in [hosted archives](../projects/dos-guest-media/tools/README.md) | 80386 AT, FreeDOS 1.4 and CWSDPMI ring-0 extender | Build an original two-frame animation, vary the frame delays, and decode the saved GIF | QEMU ran the hosted executable and reproduced the reference two-frame GIF byte for byte. The Brickwright browser probe checks the guest export with Chromium’s separate decoder. |
| **[WDe 1.1 FAT12 lab](../projects/wde-fat12/README.md)** | **GPL-2.0-only**, explicit [upstream grant](https://github.com/Baron-von-Riedesel/WDe/blob/f54e084571ec193e26f70031f798f619f9f9ba7a/readme.txt). [Hosted executable and corresponding source](../projects/dos-guest-media/tools/README.md). Brickwright generates the original sample volume. | 80386 AT, FreeDOS 1.4, 80-by-50 VGA text in Controller. | Inspect the boot sector, follow a root directory entry, edit a file byte, and reopen it from the exported floppy. | QEMU ran the hosted executable and verified the edited FAT12 file in the written floppy. Raw disk access and WDeX remain separate. |
| **[SQLite 3.46.1r1 for DOS](../projects/sqlite-dos/README.md)** | Public-domain SQLite core. Locally selected DOS binaries, CWSDPMI and DJGPP retain separate notices. | **Verified:** functional 386 AT, FreeDOS 1.4, short filenames and VGA text in Controller | Edit a SQL worksheet in Code, run it on FreeDOS, and reopen the exported database | The [transaction worksheets](../projects/sqlite-dos/README.md#try-a-rollback-and-a-commit) cover rollback, commit and reopening. Chromium and QEMU also verified the earlier worksheet. The DOS port omits advisory locking and WAL. |
| **[AMB Reader + AMBPACK](../projects/amb-reader/README.md)** | MIT for both tools and the original starter book. The user supplies the exact DOS ZIP while linked-component review remains open. | **Verified:** Reader 20250827 on 8086/XT FreeDOS with CGA. AMBPACK 20250826 builds on the host. | Follow a link and return to the index in Controller. Repack an edited article and read the updated heading from the new book. | Retain the exact notices and source pins. Third-party books have separate terms. |

### Games, browsing, networking and audio

| Candidate | License / source | Intended target / state | Learning opportunity | Admission and runtime gate |
|---|---|---|---|---|
| **[DOS Defender](https://github.com/skeeto/dosdefender-ld31)** | [Unlicense](https://github.com/skeeto/dosdefender-ld31/blob/master/UNLICENSE); upstream reports no external assets | **Candidate:** 386 real-mode DOS `.COM`, VGA and input/timer devices; host GCC build | Change projectile speed or collision logic in a small C game and observe the result | Pin/build and prove rendering, control, timing and clean exit. [Makefile](https://github.com/skeeto/dosdefender-ld31/blob/master/Makefile) targets `i386`; real mode is not an 8086 compatibility claim |
| **[Floppy Bird](../projects/floppybird/README.md)** | Publisher MIT license linked at the release commit. The image is fetched from the publisher and checked by SHA-256. | **Verified boot floppy:** functional 386 AT, 320 × 200 VGA and PS/2 keyboard | Start a round, change the palette, lose and start again | Import the boot manifest in Machines. The DOS build and speaker audio remain open. The VGA code uses `REP MOVSD`, so the 16-bit guest requires more than a strict 8086. |
| **[MicroWeb 2.1](../projects/microweb-offline/README.md)** | GPL-2.0-or-later browser source with GPL-3.0-or-later mTCP. User-supplied executable, public-domain FUNSCII font and original MIT lesson assets. | **Verified offline:** 8086 XT with FreeDOS 1.4, 1.2 MB floppy, 640 × 200 monochrome CGA | Follow two local HTML links, view a GIF diagram and run an edited start page | Chromium checked the rendered glyphs and GIF pixels, navigation and return to DOS. The packet-driver and HTTP paths remain separate. |
| **[mTCP 2025-01-10 (FreeDOS)](https://fd.lod.bz/repos/latest/html/en/net/mtcp/20250604.0/index.html)** | **GPL-3.0-or-later** in the [2025 source headers](https://github.com/jhhoward/MicroWeb/blob/master/lib/mTCP/TCPLIB/TCP.CPP); [copied upstream source release identification](https://github.com/jhhoward/MicroWeb/blob/master/lib/mTCP/00README.TXT). Exact FreeDOS package excludes HTTPServ | **Candidate, transport gated:** 8088+ real-mode DOS with matching packet driver and NIC, or qualified serial SLIP/PPP path | Fetch an original file with HTGet or exchange a known Netcat message while observing packets | Pin the GPL source/package, qualify packet-driver/device, timer/interrupt and peer paths, then prove transfer and saved bytes. A DOS shell is not network proof; do not import the excluded HTTPServ binary from another package |
| **[DOSMid 0.9.8, lite build](https://dosmid.sourceforge.net/)** | BSD-2-Clause in [source archive](https://dosmid.sourceforge.net/source98.zip) `DOSMID.C`/`DOSMID.TXT`; full build's Creative AWE32 SDK has separate terms | **Candidate:** `DOSMIDLT.EXE` on 8086 DOS; about 200 KiB conventional RAM and text display, with a selected OPL/MPU-401/serial synthesizer path | Inspect timed MIDI events and play a short original tune | Select/rebuild lite variant, whose make rule omits Creative AWE32 libraries; review remaining runtime/data. Prove timed device output and audible synthesis separately; an 8086 or DOS boot alone does not provide the synthesizer |

## Firmware

| Firmware | License basis | Recorded role | Gate for a new claim |
|---|---|---|---|
| **`buildBios`** | [MIT](https://github.com/CrispStrobe/bw-board/blob/master/LICENSE); original [ROM source](https://github.com/CrispStrobe/bw-board/blob/master/rom/bios.asm) | Proven clean-room 8086/XT BIOS | Qualify new device/boot behavior on exact XT profile |
| **Bochs legacy BIOS** | LGPL-2.1 | Proven free AT boot; vendored `roms/free-at-bios/BIOS-bochs-legacy`, Bochs 2.7 | Keep revision, ROM placement and board with guest proof |
| **Bochs VGABios** | LGPL-2.1 | VGA firmware used with free AT profile | Graphics/input acceptance remains application-specific |
| **SeaBIOS** | LGPL-2.1/3, selected component-dependent | Separate candidate; earlier bring-up hit CPU coverage, ROM-window and platform-service gaps | Reassess current board/exact image; no accepted SeaBIOS boot recorded here. Free AT operation no longer depends on it |
| **SeaVGABIOS** | LGPL-3 | Alternative free VGA firmware | Name/prove exact firmware/profile; not interchangeable evidence for Bochs image |
| **[GLaBIOS 0.4.2](../projects/glabios-xt/README.md)** | GPL-3.0-or-later for the publisher XT ROM | **Proven with explicit 5160 switch inputs:** boot a 360 KiB floppy, read a second sector and echo keyboard input on CGA | Wire the XT status inputs and address the keyboard reset and DMA refresh POST warnings before adding a Machines profile. |
| **coreboot / libreboot** | GPL-2 / GPL-2+/3, components vary | Physical-platform firmware research | Select matching platform/payload; not an automatic emulator BIOS replacement |

## Deferred ideas with distinct hardware work

- **[Classic Contiki](https://github.com/contiki-os/contiki)** —
  [BSD-3-Clause](https://github.com/contiki-os/contiki/blob/master/LICENSE).
  C64/Apple II/AVR ports do not match a generic Eater 6502 board. Revisit for a
  deliberate networking lesson after selecting board, transport and packet
  observation paths.
- **[Collapse OS](https://collapseos.org/)** — promising for a tiny computer
  building software for another. Pin source and verify its primary license
  before adding a checked license entry; board I/O, storage and self-hosting
  proofs remain separate tasks.

For a promoted candidate, record the source/artifact pin, exact machine
profile and a small observable result in its project README. The next useful
milestone is a learner changing something and observing the result; the
[learning roadmap](LEARNING-EXPERIENCES.md) specifies those outcomes.

