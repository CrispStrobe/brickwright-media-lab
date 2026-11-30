#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Build the redistributable KIM-1 SPI disk from the exact upstream release."""

import argparse
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

from minimal_disk import (
    DEVELOPMENT_FILES, LICENSE_SHA256, LLVM_LICENSE_SHA256, SYSTEM_FILES,
    minimal_disk, verified_bytes, write_archive,
)


UPSTREAM_SHA256 = "156090198dfda6b4edd82320c80fa05a543f057f0f267c451e85bbcf041fad7d"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("upstream", type=Path, help="pinned upstream kim-1-sdcard.zip")
    parser.add_argument("license", type=Path, help="LICENSE from the pinned source checkout")
    parser.add_argument("output", type=Path)
    parser.add_argument("--development", metavar="LLVM_MOS_LICENSE", type=Path,
                        help="include ASM.COM and BEDIT.COM")
    args = parser.parse_args()
    upstream_bytes = verified_bytes(args.upstream, UPSTREAM_SHA256)
    license_bytes = verified_bytes(args.license, LICENSE_SHA256)
    files = DEVELOPMENT_FILES if args.development else SYSTEM_FILES
    with ZipFile(BytesIO(upstream_bytes)) as original:
        members = {
            "bootsd.pap": original.read("bootsd.pap"),
            "diskimage.raw": minimal_disk(
                original.read("diskimage.raw"), 32 * 1024 * 1024, 16 * 512, 4096, 1024, 2, files
            ),
            "LICENSE": license_bytes,
        }
    if args.development:
        members["LLVM-MOS-LICENSE"] = verified_bytes(args.development, LLVM_LICENSE_SHA256)
    write_archive(args.output, members)


if __name__ == "__main__":
    main()
