#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Rebuild the minimal MikeOS 4.7 boot floppy from the pinned source release."""

import argparse
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from struct import pack_into, unpack_from
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile


RELEASE_SHA256 = "c7490936c527213a1413595f2b5005fc32a6af77f231aa1dcd17579f055da1f2"
PREFIX = "mikeos-4.7.0/"
SECTOR_SIZE = 512
FAT_SECTORS = 9
ROOT_SECTOR = 1 + 2 * FAT_SECTORS
DATA_SECTOR = ROOT_SECTOR + 14


def floppy_image(boot, files):
    geometry = (512, 1, 1, 2, 224, 2880, 0xF0, 9, 18, 2)
    if (len(boot) != SECTOR_SIZE or boot[-2:] != b"\x55\xaa"
            or unpack_from("<HBHBHHBHHH", boot, 11) != geometry):
        raise ValueError("Unexpected MikeOS boot geometry")

    image = bytearray(2880 * SECTOR_SIZE)
    image[:SECTOR_SIZE] = boot
    fat = bytearray(FAT_SECTORS * SECTOR_SIZE)
    fat[:3] = b"\xf0\xff\xff"
    cluster = 2
    for index, (name, data) in enumerate(files.items()):
        offset = ROOT_SECTOR * SECTOR_SIZE + index * 32
        image[offset:offset + 11] = name
        image[offset + 11] = 0x20
        pack_into("<HHHI", image, offset + 22, 0, 0x21, cluster, len(data))
        for start in range(0, len(data), SECTOR_SIZE):
            block = data[start:start + SECTOR_SIZE]
            offset = (DATA_SECTOR + cluster - 2) * SECTOR_SIZE
            image[offset:offset + len(block)] = block
            next_cluster = cluster + 1 if start + SECTOR_SIZE < len(data) else 0xFFF
            entry = cluster + cluster // 2
            previous, = unpack_from("<H", fat, entry)
            value = ((previous & 0xF) | (next_cluster << 4) if cluster & 1
                     else (previous & 0xF000) | next_cluster)
            pack_into("<H", fat, entry, value)
            cluster += 1

    image[SECTOR_SIZE:ROOT_SECTOR * SECTOR_SIZE] = fat * 2
    return image


def component(archive, root, source):
    released = archive.read(PREFIX + str(Path(source).with_suffix(".bin")))
    if root is None:
        return released
    path = root / source
    output = path.with_suffix(".bin")
    subprocess.run(
        ["nasm", "-O0", "-w+orphan-labels", "-f", "bin", "-o", output.name, path.name],
        cwd=path.parent, check=True,
    )
    data = output.read_bytes()
    if data != released:
        raise ValueError(f"Assembly of {source} differs from the pinned release")
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("release_zip", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--reassemble", action="store_true",
                        help="use NASM 3.02 to rebuild and compare the three components")
    args = parser.parse_args()
    release = args.release_zip.read_bytes()
    if sha256(release).hexdigest() != RELEASE_SHA256:
        raise ValueError("MikeOS release ZIP checksum differs")
    with ZipFile(BytesIO(release)) as archive, TemporaryDirectory() as directory:
        root = Path(directory) if args.reassemble else None
        if root is not None:
            sources = ["source/bootload/bootload.asm", "source/kernel.asm",
                       "programs/lines.asm", "programs/mikedev.inc"]
            sources.extend(name.removeprefix(PREFIX) for name in archive.namelist()
                           if name.startswith(PREFIX + "source/features/") and name.endswith(".asm"))
            for name in sources:
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(archive.read(PREFIX + name))
        boot = component(archive, root, "source/bootload/bootload.asm")
        files = {
            b"KERNEL  BIN": component(archive, root, "source/kernel.asm"),
            b"LINES   BIN": component(archive, root, "programs/lines.asm"),
            b"LICENSE TXT": archive.read(PREFIX + "doc/LICENSE.TXT"),
        }
        args.output.write_bytes(floppy_image(boot, files))


if __name__ == "__main__":
    main()
