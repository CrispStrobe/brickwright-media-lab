#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Build the GW-BASIC lesson floppy from four checksum-pinned archives."""

import argparse
from io import BytesIO
from pathlib import Path
import runpy
from zipfile import ZIP_STORED, ZipFile, ZipInfo


HERE = Path(__file__).resolve().parent
BOOT = runpy.run_path(str(HERE.parent / "dos-guest-media/prepare.py"))
GW_ARCHIVE = "077e4b36c079fecbd127cc85a01ce6b4d6ad9e8546c7e6a6d43e5c3a37243d6b"
GW_EXE = "ceb0c57c1c31981844a2e41b375cd14f77630e3e200419fe746b501d21dcf333"


def verified(path, digest):
    content = path.read_bytes()
    if BOOT["sha256"](content) != digest:
        raise ValueError(f"Checksum differs: {path}")
    return content


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inputs", type=Path, help="directory with GWB26A05.ZIP, freedos14.zip, kernel.zip and freecom.zip")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    with ZipFile(BytesIO(verified(args.inputs / "GWB26A05.ZIP", GW_ARCHIVE))) as release:
        executable = release.read("DEVEL/GWBASIC/GWBASIC.EXE")
    if BOOT["sha256"](executable) != GW_EXE:
        raise ValueError("GW-BASIC executable checksum differs")
    notices = [
        ("GWB-MIT.TXT", (HERE / "LICENSE-GWBASIC").read_text().replace("\n", "\r\n").encode("ascii")),
        ("DOS-MIT.TXT", (HERE / "LICENSE-MSDOS").read_bytes() + b'\n'),
    ]
    program = (HERE / "PROG.BAS").read_text(encoding="ascii")
    sample = ("\r\n".join(program.splitlines()) + "\r\n").encode("ascii")
    with (
        ZipFile(BytesIO(verified(args.inputs / "freedos14.zip", BOOT["INPUTS"]["freedos14.zip"]))) as floppy,
        ZipFile(BytesIO(verified(args.inputs / "kernel.zip", BOOT["INPUTS"]["kernel.zip"]))) as kernel,
        ZipFile(BytesIO(verified(args.inputs / "freecom.zip", BOOT["INPUTS"]["freecom.zip"]))) as freecom
    ):
        image = BOOT["boot_floppy"](
            floppy.read("720k/x86BOOT.img"), kernel.read("BIN/KERNL86.SYS"), freecom.read("BIN/COMMAND.COM"),
            startup=b"@ECHO OFF\r\nGWBASIC PROG.BAS\r\n",
            root_files=[("GWBASIC.EXE", executable), ("PROG.BAS", sample),
                        ("LESSON.TXT", (HERE / "LICENSE").read_bytes()), *notices],
        )
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / "gwbasic-720.img").write_bytes(image)
    with ZipFile(args.output / "gwbasic-dos.zip", "w", compression=ZIP_STORED) as archive:
        for name, content in [("GWBASIC.EXE", executable), *notices]:
            member = ZipInfo(name)
            member.create_system = 3
            member.external_attr = 0o100644 << 16
            archive.writestr(member, content)


if __name__ == "__main__":
    main()
