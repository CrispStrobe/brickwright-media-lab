#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Derive a Pascal-M working archive from a user-supplied KIM-1 SPI release."""

import argparse
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

from minimal_disk import LICENSE_SHA256, minimal_disk, verified_bytes, write_archive


UPSTREAM_SHA256 = "156090198dfda6b4edd82320c80fa05a543f057f0f267c451e85bbcf041fad7d"
PASCAL_LICENSE_SHA256 = "b43973504aa9b5e5a68f9ec63b98c80d0ea08de209b910e6e901a17d6d1e98f5"
FILES = {b"CCP     SYS", b"BDOS    SYS", b"PASC    OBB", b"PINT    COM", b"PLOAD   COM", b"HELLO   PAS"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("upstream", type=Path, help="pinned upstream kim-1-sdcard.zip")
    parser.add_argument("cpm_license", type=Path, help="LICENSE from the pinned CP/M-65 source")
    parser.add_argument("pascal_license", type=Path, help="LICENSE from the pinned Pascal-M source")
    parser.add_argument("output", type=Path, help="new local archive path")
    args = parser.parse_args()
    upstream = verified_bytes(args.upstream, UPSTREAM_SHA256)
    with ZipFile(BytesIO(upstream)) as original:
        members = {
            "bootsd.pap": original.read("bootsd.pap"),
            "diskimage.raw": minimal_disk(original.read("diskimage.raw"), 32 * 1024 * 1024,
                                         16 * 512, 4096, 1024, 2, FILES),
            "CPM65-LICENSE": verified_bytes(args.cpm_license, LICENSE_SHA256),
            "PASCAL-M-LICENSE": verified_bytes(args.pascal_license, PASCAL_LICENSE_SHA256),
        }
    target = args.output.open("xb")
    try:
        with target:
            write_archive(target, members)
    except Exception:
        args.output.unlink()
        raise


if __name__ == "__main__":
    main()
