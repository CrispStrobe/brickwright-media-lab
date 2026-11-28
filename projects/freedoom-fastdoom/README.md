# Freedoom + FastDoom — staged DOS game package

FastDoom engine source is GPL-licensed; Freedoom replacement data is
BSD-licensed. This recipe selects a prebuilt DOS engine and game data. Those
source licenses do not establish the complete component and notice obligations
of the selected prebuilt engine:

- **Freedoom 0.13.0** — <https://github.com/freedoom/freedoom> (**BSD-3-Clause**):
  the game DATA (`freedoom1.wad`, `freedoom2.wad`), a from-scratch replacement
  for the commercial Doom IWADs.
- **FastDoom 1.3.0** — <https://github.com/viti95/FastDoom> (**GPL-2.0**):
  a speed-focused DOS Doom ENGINE (id's GPL source, heavily optimised),
  shipping prebuilt 386 DOS executables (`FDOOM.EXE` and a family
  of video-mode variants) plus tint-cache files (`*.TCF`).

The engine source and game data are **separately licensed** (GPL-2 code,
BSD-3 data). The manifest and `fetch.sh` keep the two downloads distinct.

## Prebuilt component review

Bundling status: **pending exact component review**. The pinned engine's
[license](https://github.com/viti95/FastDoom/blob/1.3.0/FASTDOOM/LICENSE),
[link specification](https://github.com/viti95/FastDoom/blob/1.3.0/FASTDOOM/fdoom.lnk)
and [stub binding](https://github.com/viti95/FastDoom/blob/1.3.0/stub.bat)
are distinct inputs to that review. Admit the selected executable's actual
extender/runtime and linked-library identities, corresponding source and
required notices before describing the prebuilt package as fully libre or
redistributable as a bundle. The root engine license alone is insufficient.
The tested `FDOOM13H.EXE` identifies DOS/32A and the Open Watcom C/C++32
runtime. The upstream link specification lists `noemu387.lib`,
`gf1_osf.lib` and `pawe32.lib`. The individual component versions,
corresponding source and required notices still need review.

## Measured startup

FreeDOS 1.4 boots from the official 1.2 MB floppy with a separate 34,816,000-byte
FAT16 data disk (500 cylinders, 8 heads, 17 sectors). Place `FDOOM13H.EXE`
and Phase 1 as `FREEDM1.WAD` on C:. The 8 MiB run also included
`FREEDM1.TCF`. From C:, the boot script ran:

```dos
FDOOM13H -iwad FREEDM1.WAD -nosound -nomouse -warp 1 1
```

The emulator used the free Bochs AT and LGPL VGA ROMs. Both memory profiles
reached `adding freedm1.wad` and the texture initialization progress bar.
The 4 MiB run reached this point within 99 million machine steps. QEMU also
displayed that progress bar with the same 4 MiB disk pair and continued
issuing ATA reads. Gameplay, Controller input, sound and a usable startup
time remain unverified. The package stays staged while these checks and the
prebuilt component review are open.

The Brickwright browser regression independently boots the paired disks and
reads a marker placed after 28 MiB on C:. It uses an original test file and
the official FreeDOS boot floppy.

## Provenance (pinned in `fetch.sh`)

- Freedoom `freedoom-0.13.0.zip` — sha256 `3f9b264f3e3ce503b4fb7f6bdcb1f419d93c7b546f4df3e874dd878db9688f59` (24,143,781 B); yields `freedoom1.wad` (28.8 MB) + `freedoom2.wad`, `COPYING.txt` (BSD-3)
- FastDoom `FastDoom_1.3.0.zip` — sha256 `4b805f3f712362d53797b3109ebf4651adb3bf28b903c91c4c477eba56121d6f` (16,504,321 B); yields `FDOOM.EXE` + video-mode variants + `DOOM*.TCF`
- Tested executable `FDOOM13H.EXE` (817,092 B) — SHA-256 `833b9a427b43a6f5685bc91f3d9adedc21d0f327902913bb11002f4e1929ccbd`
- Tested `freedoom1.wad` (28,795,076 B) — SHA-256 `7323bcc168c5a45ff10749b339960e98314740a734c30d4b9f3337001f9e703d`
- Machine `i80386` (protected mode, VGA, DOS host)

## Run it

```sh
./fetch.sh     # downloads + sha-verifies both releases, unpacks the WAD + engine
```

Use the measured startup recipe above to reproduce the guest probe. Both
archives are fetched from upstream.
