# Pico Logo RP2040 firmware notices

The Hello and Parcel firmware use the original Pico Logo sources at
[`8145b881`][logo]. The unmodified Logo examples are compiled to C99 and linked
with the upstream UART host. [Build and verification](README.md) records the
build commands and the reviewed firmware hashes.

| Linked input | Exact source and notices |
|---|---|
| Pico Logo application and UART host | [Pico Logo source][logo] and [MIT notice](notices/CrispLogo-MIT.txt) |
| RP2040 SDK, startup, boot stage and peripheral code | Copyright 2019–2025 Raspberry Pi (Trading) Ltd. [Pico SDK 2.2.0 at `a1438dff`][sdk] and [BSD-3-Clause notice](notices/Pico-SDK-BSD-3-Clause.txt) |
| Pico SDK formatter | [Pico SDK `pico_printf` source][printf], [MIT notice](notices/pico-printf-MIT.txt) and [source file notice](notices/pico-printf-source-notice.txt) |
| Newlib AArch32 bare-metal runtime | The `thumb/v6-m/nofp` objects in the [Arm GNU Toolchain 14.2.Rel1 sources][arm-source], [Newlib’s license notices](notices/COPYING.NEWLIB) and [selected Arm and conversion source notices](notices/newlib-selected-source-notices.txt) |
| GCC AArch32 bare-metal runtime and CRT objects | The [Arm GNU Toolchain 14.2.Rel1 sources][arm-source] with [GPL version 3](notices/GPL-3.0.txt) and the [GCC Runtime Library Exception 3.1](notices/GCC-Runtime-Exception-3.1.txt) |

The `LicenseRef-Arm-GNU-Runtime` term on the machine manifests refers to the
Newlib and GCC notices above. The archive members recorded in the [Hello
map](notices/hello-link-inputs.txt) and [Parcel map](notices/parcel-link-inputs.txt)
are the firmware build’s Arm library inputs. The complete official toolchain
source archive has SHA-256
`e6405f20f8a817a50d92dbf7974d0ee77708dfdf9e79900a59c5d343b464ef9c`.
The [Arm release page][arm] provides the binary toolchain and source information.

[logo]: https://github.com/CrispStrobe/pico-logo/tree/8145b881791bbd1aec135d2a952a588e6a6f513d
[sdk]: https://github.com/raspberrypi/pico-sdk/tree/a1438dff1d38bd9c65dbd693f0e5db4b9ae91779
[printf]: https://github.com/raspberrypi/pico-sdk/tree/a1438dff1d38bd9c65dbd693f0e5db4b9ae91779/src/rp2_common/pico_printf
[arm]: https://developer.arm.com/downloads/-/arm-gnu-toolchain-downloads
[arm-source]: https://developer.arm.com/-/media/Files/downloads/gnu/14.2.rel1/srcrel/arm-gnu-toolchain-src-snapshot-14.2.rel1.tar.xz
