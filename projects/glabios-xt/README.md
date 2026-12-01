# GLaBIOS 0.4.2 on the functional PC/XT

This probe uses the published XT 5160 8088 ROM from
[GLaBIOS v0.4.2](https://github.com/640-KB/GLaBIOS/releases/tag/v0.4.2).
The manifest pins the exact 8 KiB release artifact and its
[corresponding source](https://github.com/640-KB/GLaBIOS/tree/b98b0fe396466fa41466a9521f40987c989ae077).
The [assembly source header](https://github.com/640-KB/GLaBIOS/blob/b98b0fe396466fa41466a9521f40987c989ae077/src/GLABIOS.ASM)
grants GPLv3 or later. The probe fetches the ROM from the publisher and
checks its SHA-256. The original boot fixture is MIT.

```sh
projects/glabios-xt/fetch.sh
BW_BOARD_DIR=/path/to/bw-board node projects/glabios-xt/proof.mjs
```

The ROM starts at physical `0xFE000`. The unbound PC/XT enters the fatal
parity beep path when the default high value on PPI Port C bit 7 is read
as a motherboard parity fault. The proof wires both 5160 switch banks
to the low nibble of Port C through Port B bit 3 and sets the parity and
channel check inputs to their inactive levels.

With these inputs POST reports 640 KiB, CGA and one floppy, then displays
`POST Error` with `Key DMA`. The proof presses Enter to acknowledge the
warnings. The floppy controller boots the original 360 KiB probe disk.
Its program calls INT 13h to read sector 2, shows the result through
INT 10h and echoes three characters read through INT 16h.

The proof passed on the Media Lab CI board pin `4869e777` and the
Brickwright board pin `7ae919fd`. The XT keyboard reset response and DMA
refresh POST checks remain open. Brickwright Machines does not expose
this BIOS profile yet.

Rebuild the two-sector fixture with NASM.

```sh
nasm -f bin projects/glabios-xt/boot.asm -o /tmp/glabios-xt-boot.bin
cmp /tmp/glabios-xt-boot.bin projects/glabios-xt/boot.bin
```
