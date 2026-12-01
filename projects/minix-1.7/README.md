# MINIX 1.7.5 on the 8086 PC/XT

The 1.44 MB MINIX 1.7.5 floppy reaches an interactive root shell on the
640 KiB PC/XT. The boot monitor defaults to a RAM-disk root. Set
`rootdev=fd0` to keep the root filesystem on the floppy and free the
memory for the kernel and user programs. This follows the documented
low-memory boot path. [MINIX usage manual](https://minix1.woodhull.com/manpages/man8/usage.8.html)

## Boot in Brickwright

The [published floppy](minix17.img) contains the original uncompressed
publisher bytes. The [machine manifest](brickwright-media.json) and
[license](LICENSE) accompany the image. Verify it against the publisher
archive from the repository root.

```sh
projects/minix-1.7/fetch.sh
```

Open **Machines → 8086 → MINIX 1.7.5** and choose **Run** to download the
verified floppy. If remote machine images are disabled, choose the original
`minix17.img` in the same item. **Boot a local 8086 floppy** also accepts the
image. Click the Controller screen for keyboard input.
[Brickwright integration](https://github.com/CrispStrobe/brickwright/commit/9d75e0d843abfd5a25d44226ceb9169f972315cc)

1. Press **Esc** at the MINIX boot monitor.
2. Enter `rootdev=fd0`, then enter `boot`.
3. At the XT date prompt, enter a date and time in `MMDDYYhhmmss` format.
   The proof uses `010196120000`.
4. At `noname login:`, enter `root`. Run `echo minix-xt-works` at the
   shell prompt.

The kernel reported real mode, 640 KiB of memory and a zero-sized RAM disk
on the tested PC/XT. The commands run from the unmodified publisher floppy.
MINIX 2.0.4 has a separate [386 AT path](../minix-2.0/README.md).

## Save and reopen a file

Create a file and flush the disk from the root shell.

```sh
echo minix-xt-floppy-write > /bwprobe.txt
sync
```

Save the floppy image from Controller, boot that saved image in a fresh
PC/XT session using the same boot commands, and run `cat /bwprobe.txt`.
The command-line app check exported the floppy and read the file back after
the fresh boot.

## Verify from the command line

```sh
BW_BOARD_DIR=/path/to/bw-board node projects/minix-1.7/proof.mjs
```

The check boots the image, types the monitor and date commands through the
emulated XT keyboard, logs in, and checks the guest shell’s response. It also writes a file,
captures the floppy, boots a fresh PC/XT, and reads that file back.

The [media manifest](brickwright-media.json) records the publisher archive,
notice and floppy SHA-256 digests and the 80 × 2 × 18 geometry. The original
MINIX source license is BSD-3-Clause. The fetch downloads the publisher’s
[MINIX 1.7.5 QD floppy](https://github.com/davidgiven/minix2/files/917980/minix-1.7-combo-1440kB.img.gz)
and the [pinned source notice](https://github.com/davidgiven/minix2/blob/53fce25cc39d7692ed47f89a2b3a6c46f10c61a1/LICENSE).
