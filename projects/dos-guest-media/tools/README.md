# DOS tools for Machines

These archives contain the selected, unchanged executables and their notices.
They use the [shared FreeDOS boot floppy](../README.md). gifsicle also uses
the separately published CWSDPMI extender. [Artifact sizes and SHA-256](artifacts.json)

| Tool | Binary and licence | Source and upstream release |
| --- | --- | --- |
| WDe 1.1 | [Real-mode disk editor and GPL-2.0-only notice](wde-dos.zip) | [Corresponding assembler source and build rules](wde-source.zip) from the [FreeDOS WDe 1.1 package](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/disk/wde.zip) |
| lDebug r10 | [Uncompressed real-mode debugger and original notices](ldebug-dos.zip). The authors offer MIT, BSD-2-Clause or Fair. The package keeps all three notices. | [Original lDebug r10 distribution with source](https://pushbx.org/ecm/download/ldebug/ldebug10.zip) |
| gifsicle 1.92a | [DOS executable, GPL-2.0-only notice and DJGPP runtime notices](gifsicle-dos.zip) | [Configured source, DOS patch and build instructions](gifsicle-source.zip) from the [FreeDOS gifsicle package](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/util/gifsicle.zip). [DJGPP 2.05 development archive](https://www.delorie.com/pub/djgpp/current/v2/djdev205.zip) |

The gifsicle source archive omits the upstream logos and regression test
fixtures. Its DOS build uses the supplied source, headers and configuration.
See its `README.DOS` and use `make gifsicle` to build the selected executable.
The WDe sources include the original assembler rules.

To regenerate the archives, save the publisher downloads as `wde.zip`,
`ldebug10.zip` and `gifsicle.zip`, and copy [emu387.zip](../emu387.zip) into the
same directory for the original DJGPP notices.

```sh
python3 projects/dos-guest-media/tools/prepare.py INPUT_DIRECTORY OUTPUT_DIRECTORY
```

The generator checks the exact publisher archives before reading them and
preserves the bytes of each selected member.

Verify the published artifacts offline from the repository root.

```sh
python3 projects/dos-guest-media/tools/verify.py
python3 -m unittest discover -s projects/dos-guest-media/tools -v
```

The check reads all five archives, including the DJGPP notices and the
corresponding source and build files for WDe and gifsicle. The two GPL notice
files must match their respective source archives byte for byte. The tests
also exercise corrupted downloads and repackaged archives with updated
checksums. Guest execution has separate checks.
