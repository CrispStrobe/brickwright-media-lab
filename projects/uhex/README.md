# uHex on FreeDOS

uHex is Mateusz Viste’s DOS hex editor. This lesson uses the English executable
from the FreeDOS 1.4 package, alongside the notice shipped in that archive. The
package metadata lists 1.0.4a. The executable comes from the 2015 release.

- [Upstream project and BSD-2-Clause grant](https://uhex.sourceforge.net/)
- [FreeDOS 1.4 package metadata](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/html/en/edit/uhex/20250410.1/index.html)
- [FreeDOS 1.4 package ZIP](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/edit/uhex.zip)

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| FreeDOS 1.4 `uhex.zip` | 36,915 | `d72e39957411d43d9a36974137bd325f64e133b8185e6969218f0b762076dca3` |
| `EDIT/UHEX/UHEX.COM` | 11,006 | `66cc6d8acb9ecce126cda570d74526d6d79cc0d7f87124542f459e6f1fd6853a` |
| `EDIT/UHEX/UHEX.TXT` | 3,334 | `a622879c4bdbe972e977c16080641dbf91ba53ecb44bfa8ba8c5a4d260a201a8` |

The archive includes C sources and makefiles under `SOURCE/UHEX`. The included
documentation identifies Turbo C 2.01 as the author’s DOS build tool and the
makefiles also provide an Open Watcom route. The compiler runtime in the
selected prebuilt COM still needs independent component review. Brickwright
asks the user to supply the original ZIP. The executable and the notice stay
together on the session floppy.

## Edit and reopen a byte

1. In Brickwright, open **Machines → 8086 or 80386 → uHex 1.0.4a (DOS)**. Select the FreeDOS 1.4
   Floppy Edition ZIP, or the matching boot image (`720k/x86BOOT.img` for
   XT, `120m/x86BOOT.img` for AT), then the uHex ZIP above. Start the guest.
2. Focus the Controller screen. uHex opens the original fixture
   `SAMPLE.BIN` at offset zero. Type `43` to change the first byte from
   `42` (B) to `43` (C).
3. Press Alt+S in uHex. After **File saved.** appears, press Esc to close the
   file and flush the DOS library’s buffered write. At the DOS prompt, click
   **Save image**.
4. In Machines, select **Boot a local 8086 floppy** on XT or **FreeDOS VGA**
   on AT. Select the exported image and boot. uHex opens the edited file
   from the new session.

Chromium verified the complete edit, save, export and reboot workflow on PC/XT
with CGA and on the 386 AT with VGA. The XT floppy BIOS translates Alt+letter
to a zero ASCII byte with the key's BIOS scan code in the high byte. This
allows uHex to distinguish Alt+S from plain s.

## Headless edit and reopen

From the Media Lab root, use `unzip` and the Board checkout pinned by CI.

```sh
BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs --project uhex --fetch
```

The check downloads the original uHex archive and the [Brickwright XT BIOS][xt-bios].
That BIOS translates Alt+letter into the BIOS scan-code/zero-ASCII form expected
by uHex. With the base Board BIOS, Alt+S reaches uHex as a plain `s` and the
editor rejects it. The AT run uses the Board checkout’s Bochs and VGA BIOS.

On each machine the test types `43`, saves with Alt+S, closes uHex, verifies
the entire exported `SAMPLE.BIN`, and opens it after a cold boot of that
export. Both FreeDOS images come from Media Lab’s pinned guest media.
Omit `--fetch` to repeat the checks with the local downloads. If the primary FreeDOS
archive is unavailable, the fetcher tries the ICM mirror and checks the same
SHA-256 before using the package.

[xt-bios]: https://github.com/CrispStrobe/brickwright/blob/f72aec319332a6d175d8e130e2d9bdd844a47a4c/scripts/build-i8086-xt-bios.mjs
