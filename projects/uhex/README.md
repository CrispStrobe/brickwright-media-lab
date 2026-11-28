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

1. In Brickwright, open **Machines → 80386 → uHex 1.0.4a (DOS)** and select
   the FreeDOS 1.4 Floppy Edition ZIP or its `120m/x86BOOT.img`, then the
   uHex ZIP above. Start the guest.
2. Focus the Controller screen. uHex opens the original fixture
   `SAMPLE.BIN` at offset zero. Type `43` to change the first byte from
   `42` (B) to `43` (C).
3. Press Alt+S in uHex. After **File saved.** appears, press Esc to close the
   file and flush the DOS library’s buffered write. At the DOS prompt, click
   **Save image**.
4. Open **Machines → 80386 → FreeDOS VGA**, select the exported
   image and boot. uHex opens the edited file from the new session.

The complete workflow runs on the AT profile with the bundled Bochs BIOS and
VGA firmware. On the PC/XT, the editor launched and changed the first byte in
memory. That BIOS returned plain `s` for Alt+S, so the XT disk save remains
open. Test evidence for the selected English COM covers VGA text, keyboard,
FAT12 write and exported-image readback on AT.
