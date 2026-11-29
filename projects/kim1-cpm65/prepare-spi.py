#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Build the redistributable KIM-1 SPI disk from the exact upstream release."""

import argparse
import hashlib
from io import BytesIO
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


UPSTREAM_SHA256 = "156090198dfda6b4edd82320c80fa05a543f057f0f267c451e85bbcf041fad7d"
LICENSE_SHA256 = "350999c0c37fe0ba35954cbd832282afc7c59e0f1396c37a58a5933056e5376f"
DISK_SIZE = 32 * 1024 * 1024
BOOT_TRACK_SIZE = 16 * 512
BLOCK_SIZE = 4096
DIRECTORY_SIZE = 1024 * 32
SYSTEM_FILES = {b"CCP     SYS", b"BDOS    SYS", b"HELLO   ASM"}


def verified_bytes(path, expected):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError(f"Checksum mismatch for {path}")
    return data


def minimal_disk(upstream):
    if len(upstream) != DISK_SIZE:
        raise ValueError("Unexpected KIM-1 SPI disk size")
    disk = bytearray(b"\xe5") * DISK_SIZE
    disk[:BOOT_TRACK_SIZE] = upstream[:BOOT_TRACK_SIZE]
    retained = set()
    retained_blocks = set()
    for offset in range(BOOT_TRACK_SIZE, BOOT_TRACK_SIZE + DIRECTORY_SIZE, 32):
        entry = upstream[offset:offset + 32]
        name = bytes(value & 0x7f for value in entry[1:12])
        if entry[0] != 0 or name not in SYSTEM_FILES:
            continue
        if name in retained:
            raise ValueError(f"Unexpected additional extent for {name!r}")
        retained.add(name)
        disk[offset:offset + 32] = entry
        for slot in range(16, 32, 2):
            block = int.from_bytes(entry[slot:slot + 2], "little")
            if block == 0:
                continue
            start = BOOT_TRACK_SIZE + block * BLOCK_SIZE
            if block < DIRECTORY_SIZE // BLOCK_SIZE or start + BLOCK_SIZE > DISK_SIZE or block in retained_blocks:
                raise ValueError(f"Invalid allocation for {name!r}: block {block}")
            retained_blocks.add(block)
            disk[start:start + BLOCK_SIZE] = upstream[start:start + BLOCK_SIZE]
    if retained != SYSTEM_FILES:
        raise ValueError(f"Missing system files: {SYSTEM_FILES - retained}")
    return disk


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("upstream", type=Path, help="pinned upstream kim-1-sdcard.zip")
    parser.add_argument("license", type=Path, help="LICENSE from the pinned source checkout")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    upstream_bytes = verified_bytes(args.upstream, UPSTREAM_SHA256)
    license_bytes = verified_bytes(args.license, LICENSE_SHA256)
    with ZipFile(BytesIO(upstream_bytes)) as original:
        members = {
            "bootsd.pap": original.read("bootsd.pap"),
            "diskimage.raw": minimal_disk(original.read("diskimage.raw")),
            "LICENSE": license_bytes,
        }
    with ZipFile(args.output, "w") as archive:
        for name, data in members.items():
            entry = ZipInfo(name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)


if __name__ == "__main__":
    main()
