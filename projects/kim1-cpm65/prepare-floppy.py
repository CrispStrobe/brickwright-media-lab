#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Build a Corsham or K-1013 archive from a pinned CP/M-65 release."""

import argparse
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

from minimal_disk import (
    DEVELOPMENT_FILES, LICENSE_SHA256, LLVM_LICENSE_SHA256, PASCAL_FILES, PASCAL_LICENSE_SHA256, SYSTEM_FILES,
    minimal_disk, verified_bytes, write_archive, write_new_archive,
)
from pascal_media import paper_tape, runtime_notices


PROFILES = {
    "corsham": (
        "cbdba313cc503995d80009b194253cce589cfeed76cc9668a1de2b83a926f0e0",
        "bootsdshield.pap", "CPM-BOOT.DSK",
    ),
    "k1013": (
        "9b3fe45a55136d993f8ec8e8b2e7e235df4b864a27dd549b7702eb6e71083534",
        "boot.pap", "diskimage.imd",
    ),
}
TRACKS = 77
SECTORS = 26
SECTOR_SIZE = 256
TRACK_SIZE = SECTORS * SECTOR_SIZE
DISK_SIZE = TRACKS * TRACK_SIZE


def decode_imd(original):
    """Read the pinned single-sided mkimd layout in logical sector order."""
    disk = bytearray(DISK_SIZE)
    track_headers = []
    stream = BytesIO(original)
    stream.seek(original.index(b"\x1a") + 1)
    for cylinder in range(TRACKS):
        if stream.read(5) != bytes((3, cylinder, 0, SECTORS, 1)):
            raise ValueError(f"Unexpected IMD track header at cylinder {cylinder}")
        order = stream.read(SECTORS)
        if set(order) != set(range(SECTORS)):
            raise ValueError(f"Invalid IMD sector map at cylinder {cylinder}")
        track_headers.append(order)
        for sector in order:
            kind = stream.read(1)
            if kind == b"\x01":
                data = stream.read(SECTOR_SIZE)
            elif kind == b"\x02":
                data = stream.read(1) * SECTOR_SIZE
            else:
                raise ValueError(f"Unsupported IMD sector type: {kind!r}")
            if len(data) != SECTOR_SIZE:
                raise ValueError("Truncated IMD sector")
            offset = cylinder * TRACK_SIZE + sector * SECTOR_SIZE
            disk[offset:offset + SECTOR_SIZE] = data
    if stream.read(1):
        raise ValueError("Unexpected data after the last IMD track")
    return disk, track_headers


def encode_imd(disk, track_headers):
    image = bytearray(b"IMD 1.18: Minimal CP/M-65 for KIM-1\r\n\x1a")
    for cylinder, order in enumerate(track_headers):
        image.extend(bytes((3, cylinder, 0, SECTORS, 1)))
        image.extend(order)
        for sector in order:
            offset = cylinder * TRACK_SIZE + sector * SECTOR_SIZE
            data = disk[offset:offset + SECTOR_SIZE]
            if data.count(data[0]) == SECTOR_SIZE:
                image.extend((2, data[0]))
            else:
                image.append(1)
                image.extend(data)
    return image


def verify_pascal_rebuild(profile, obj, shared, tape, disk):
    """Match the two boot components and the six compact disk files to compiler output."""
    loader, bios = ("bootsdshield", "bios-sdshield") if profile == "corsham" else ("boot", "bios-k1013")
    arch = obj / "src/arch/kim-1"
    if tape != paper_tape((arch / f"boot/+{loader}.bin/{loader}.bin").read_bytes()):
        raise ValueError(f"{profile}: rebuilt loader differs from the original tape")
    binary = (arch / f"+{bios}" / bios).read_bytes()
    if not binary or len(binary) > TRACK_SIZE or disk[:TRACK_SIZE] != binary.ljust(TRACK_SIZE, b"\xe5"):
        raise ValueError(f"{profile}: rebuilt BIOS differs from the original boot track")
    checksums = {}
    for line in Path(__file__).with_name("PASCAL-SPI-SHA256SUMS").read_text().splitlines():
        digest, filename = line.split()
        checksums[filename] = digest
    seen = set()
    for offset in range(TRACK_SIZE, TRACK_SIZE + 128 * 32, 32):
        entry = disk[offset:offset + 32]
        if entry[0] == 0xe5:
            continue
        name = bytes(value & 0x7f for value in entry[1:12])
        if entry[0] != 0 or name not in PASCAL_FILES or name in seen:
            raise ValueError(f"{profile}: unexpected Pascal disk entry {name!r}")
        filename = ".".join(part.decode("ascii").rstrip() for part in (name[:8], name[8:]))
        binary = verified_bytes(shared / filename, checksums[filename])
        blocks = [TRACK_SIZE + block * 2048 for block in entry[16:32] if block]
        data = b"".join(disk[start:start + 2048] for start in blocks)
        if not binary or not data.startswith(binary) or any(data[len(binary):]):
            raise ValueError(f"{profile}: {filename} differs from the source build or has nonzero slack")
        seen.add(name)
    if seen != PASCAL_FILES:
        raise ValueError(f"{profile}: missing rebuilt Pascal files")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("profile", choices=PROFILES)
    parser.add_argument("upstream", type=Path)
    parser.add_argument("license", type=Path, help="LICENSE from the pinned source checkout")
    parser.add_argument("output", type=Path)
    payload = parser.add_mutually_exclusive_group()
    payload.add_argument("--development", metavar="LLVM_MOS_LICENSE", type=Path,
                         help="include ASM.COM and BEDIT.COM")
    payload.add_argument("--pascal", metavar="PASCAL_M_LICENSE", type=Path,
                         help="build a Pascal-M floppy with compiler, loader and example")
    parser.add_argument("--distribution-notices", type=Path, metavar="DIRECTORY",
                        help="include pinned runtime notices, credits, and source receipts")
    parser.add_argument("--verify-rebuild", type=Path, nargs=2, metavar=("CPM65_OBJ", "SHARED"),
                        help="verify the tape, boot track and shared Pascal files against build outputs")
    args = parser.parse_args()
    if (args.distribution_notices or args.verify_rebuild) and not args.pascal:
        parser.error("--distribution-notices and --verify-rebuild require --pascal")
    sha256, tape_name, disk_name = PROFILES[args.profile]
    upstream = verified_bytes(args.upstream, sha256)
    notice = verified_bytes(args.license, LICENSE_SHA256)
    notice = notice.replace(
        b"Copyright (c) 2022, David Given\n",
        b"Copyright (c) 2022, David Given\nCopyright (c) 2024, Eduardo Casino (KIM-1 port)\n",
    )
    with ZipFile(BytesIO(upstream)) as archive:
        tape = archive.read(tape_name)
        disk = archive.read(disk_name)
    if args.profile == "k1013":
        disk, track_headers = decode_imd(disk)
    files = SYSTEM_FILES
    if args.development:
        files = DEVELOPMENT_FILES
    elif args.pascal:
        files = PASCAL_FILES
    disk = minimal_disk(disk, DISK_SIZE, TRACK_SIZE, 2048, 128, 1, files)
    if args.verify_rebuild:
        verify_pascal_rebuild(args.profile, *args.verify_rebuild, tape, disk)
    if args.profile == "k1013":
        disk = encode_imd(disk, track_headers)
    members = {tape_name: tape, disk_name: disk, "LICENSE": notice}
    if args.development:
        members["LLVM-MOS-LICENSE"] = verified_bytes(args.development, LLVM_LICENSE_SHA256)
    if args.pascal:
        members["PASCAL-M-LICENSE"] = verified_bytes(args.pascal, PASCAL_LICENSE_SHA256)
        if args.distribution_notices:
            members.update(runtime_notices(args.distribution_notices))
            for name in ("PASCAL-M-FLOPPY.md", "PASCAL-M-PREFLIGHT.md", "PASCAL-SPI-SHA256SUMS"):
                members[name] = Path(__file__).with_name(name).read_bytes()
        write_new_archive(args.output, members)
    else:
        write_archive(args.output, members)


if __name__ == "__main__":
    main()
