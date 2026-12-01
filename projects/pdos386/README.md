# PDOS/386 on the functional 386 AT

The 32-bit guest reaches PCOMM on the 4 MiB AT with LGPL Bochs BIOS and
VGABios. At 15 million steps the guest was still reading the kernel.
The repeatable test reached the interactive `C:\]` prompt after about
58 million steps. The BIOS message `Booting from Hard Disk...` stays on the
screen during that load. The proof reports disk progress every five million
steps and fails if the prompt is absent after 90 million.

On an Apple Silicon Mac, the board proof reached the prompt in 57.1 seconds
on a repeat run after host load dropped. The complete check took 64.9
seconds and used 38.6 seconds of process CPU time. During heavy contention,
the prompt took about 833 seconds from CLI launch. QEMU 11.0.2 with a 486
CPU and 4 MiB reached the prompt in 84.9 seconds in a separate run while the
host was heavily loaded. The board proof prints elapsed boot time on each
run. The headless app run below advanced the emulator directly. Installed
desktop Controller timing remains unmeasured.

## Prepare a local disk

Start with the reviewed [publisher ZIP](https://www.pdos.org/pdos.zip), SHA-256
`46da1f8083d9dc1951011832a3fa471c675dba0b93c853707a8fdcd2c0e2f7db`.
The publisher updates this URL in place. Extract its `pdos.vhd` locally.
The recipe accepts the exact fixed VHD with SHA-256
`9ec1ded92f2ca19148c79314879d1223a9ba038b91e9bf51baab3acf6be09af7`.

```sh
node projects/pdos386/prepare.mjs /path/to/pdos.vhd /path/to/pdos386.img
```

The conversion verifies the VHD data, CHS geometry and partition end. It
removes the VHD footer and one zero-filled sector after the active partition.
The raw result is 488,742,912 bytes with geometry 947 × 16 × 63 and SHA-256
`8284695f2ca35979402900bb722b97e9268d6a5f27d4a1ba46dbb0d21903ce6c`.
Existing output files are preserved.

In Brickwright, open **Machines → 80386 → Boot a local DOSBox HDD** and
select `pdos386.img` and [pdos386.conf](pdos386.conf). The configuration gives
the loader the CHS geometry and selects the hard disk as the boot device.
Select **Boot disk**. A headless Node/JSDOM check drove both file inputs and
the real Boot disk button, then advanced the production Controller video
target on Brickwright's pinned Board `7ae919fdd9c88901617d0379bb537152154868de`.
The original publisher disk reached `C:\]` in 20.9 seconds from Boot disk.
Keyboard commands read the README, copied it to `BWPROBE.TXT`, and read the
copy back in the same session. The files stayed local. That time measures
headless execution, with GUI rendering and display cadence excluded.
The installed app's **Download HDD image + JSON** action currently caps
exports at 64 MiB. This 466 MiB disk exceeds that limit. The CLI test
exercises the board's ATA export directly.

## Verify the guest

```sh
BW_BOARD_DIR=/path/to/bw-board node projects/pdos386/proof.mjs /path/to/pdos.vhd
```

The test boots the ordinary JS machine, reads the publisher's README and
copies it to `BWPROBE.TXT`. It exports the emulator's ATA image to a temporary
raw HDD file, boots a fresh AT from that file and checks that PCOMM can still
read `BWPROBE.TXT`. Both boots took 57.7 million steps in the qualification
run, with prompts after 40.0 and 50.9 seconds. The proof removes its temporary
disk and preserves the publisher VHD.

Place the publisher disk at `projects/pdos386/pdos.vhd` to run this proof
from the Media Lab verifier. Without it, the verifier records a skip.

The publisher identifies the kernel as public domain and says the full disk
contains separately copyrighted tools. The full image is supplied locally and
keeps the publisher's notices. PDOS/86 remains the separate 16-bit Machines
entry. [PDOS upstream](https://www.pdos.org/)
