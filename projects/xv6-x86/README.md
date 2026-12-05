# xv6 x86 file links

Build MIT-licensed [xv6-public at eeb7b415](https://github.com/mit-pdos/xv6-public/tree/eeb7b415dbcb12cc362d0783e41c3d1f44066b17)
for 4 MiB RAM. The machine uses the extended x86 AT profile with CR4/PSE,
APIC and IOAPIC, the LGPL Bochs legacy BIOS and VGA BIOS from bw-board, and
two ATA disks. The master has the boot sector and kernel. The slave contains
the shell, programs and writable xv6 filesystem. The guest uses COM1.

Use Node 22 and [bw-board at 4869e777](https://github.com/CrispStrobe/bw-board/tree/4869e77752e110910ac56520bc1f47a9cded97f4).
For Linux x86-64, use GCC with multilib, GNU binutils, Python 3, Perl and Make. For
macOS, use Homebrew LLVM and LLD plus Python 3, Perl and Make. The macOS
recipe uses Clang, reduces the boot sector with `-Oz` and wraps the two
embedded binary objects with LLVM objcopy before linking. Both build from
the same pinned source and set `PHYSTOP` to 4 MiB.

```sh
export BW_BOARD_DIR=/path/to/bw-board
cd projects/xv6-x86
disks="$(./build.sh)"
node proof.mjs "$disks"
node --test proof.test.mjs
```

## Use the published disks

The reviewed package includes [the boot disk](media/xv6.img),
[the filesystem disk](media/fs.img), [kernel symbols](media/kernel),
[checksums](media/SHA256SUMS) and [the upstream MIT license](media/LICENSE).
Use the disks as a pair on the 4 MiB extended x86 profile. COM1 carries the
interactive shell. The kernel ELF provides symbols for the CLI proof. With no disk directory
argument or `XV6_DISKS` override, the proof checks the two published images
against the manifest and boots them.

```sh
(cd media && shasum -a 256 --check SHA256SUMS)
node proof.mjs
node proof.mjs --pipe 42
```

The packaged bytes were built with `./build.sh --program pipe.c` from the exact
xv6 source linked above, using Homebrew Clang 23.1.6 and LLD 20.1.8 on arm64
macOS. The recipe and `pipe.c` are the source for this package. The
[machine manifest](brickwright-media.json) lists the two raw images, their
checksums and the Board profile that mounts them. Machines and Controller
integration is being qualified in [Brickwright PR #1989](https://github.com/CrispStrobe/brickwright/pull/1989).

## Build from source

The build prints the path to its fresh temporary directory. Set `XV6_SRC` to
reuse a checkout at the pinned revision. The lesson changes the disk in
emulator memory. Re-run the proof to start with the original disk files.

The proof enters this command at the xv6 shell:

```sh
echo xv6-data > first; ln first second; rm first; cat second; rm second
```

Before running it, predict what `cat second` prints after `first` is removed.
Both names refer to the same inode. Removing the first name leaves the
second reachable. In the pinned source, follow the shell through `sh.c`,
then compare `ln.c` and `rm.c` with `sys_link` and `sys_unlink` in
`sysfile.c`.

The CLI checks the command bytes delivered to the guest, the exact file data
followed by a fresh prompt, a kernel `exec` milestone, user-mode entry and
IDE IRQ 14. The installed Machines and Controller route remains a separate milestone.

## Send a byte from a child process

[pipe.c](pipe.c) is an editable xv6 user program. It creates a pipe, forks,
closes the unused ends, sends one byte from the child, then reads the byte and
reaps that specific child in the parent. The build gives the program the guest
name `bwlesson` and places it on the xv6 filesystem disk.

```sh
disks="$(./build.sh --program pipe.c)"
node proof.mjs "$disks" --pipe 42
```

Copy `pipe.c`, change `sent` from 42 to 84 and build the copy. Run the new
disk with `--pipe 84`. The proof requires the received byte, the child-reaped
message and a returned shell prompt. The source stays on the host. xv6 runs
the generated executable using its own system calls.

## Save a guest-written file and reopen it

Use [bw-board at 2d6da1e6](https://github.com/CrispStrobe/bw-board/tree/2d6da1e674013dbe639f4030932ac14897bf01c9)
for this activity. The probe writes the updated **filesystem disk** (ATA
slave) and keeps the original filesystem and boot disk intact. Choose a new
output file.

```sh
disks="$(./build.sh)"
node proof.mjs "$disks" --save-reopen ./saved-fs.img
```

The first boot observes that `bwstate` is absent, creates it and reads
`xv6-saved`. The proof exports the raw filesystem, verifies its size and
SHA-256, then starts another machine with that file as its slave disk. The
second boot only runs `cat bwstate`. Existing output paths are refused.
