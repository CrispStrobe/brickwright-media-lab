# xv6 x86 file links

Build MIT-licensed [xv6-public at eeb7b415](https://github.com/mit-pdos/xv6-public/tree/eeb7b415dbcb12cc362d0783e41c3d1f44066b17)
for 4 MiB RAM. The machine uses the extended x86 AT profile with CR4/PSE,
APIC and IOAPIC, the LGPL Bochs legacy BIOS and VGA BIOS from bw-board, and
two ATA disks. The master has the boot sector and kernel. The slave contains
the shell, programs and writable xv6 filesystem. The guest uses COM1.

Use Node 22 and [bw-board at 4869e777](https://github.com/CrispStrobe/bw-board/tree/4869e77752e110910ac56520bc1f47a9cded97f4).
For Linux x86-64, use GCC with multilib, GNU binutils, Perl and Make. For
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
IDE IRQ 14. The installed Machines/Controller route and disk export/reopen
remain separate milestones.
