# SPDX-License-Identifier: MIT
"""Build minimal CP/M images and deterministic release archives."""

import hashlib
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


LICENSE_SHA256 = "350999c0c37fe0ba35954cbd832282afc7c59e0f1396c37a58a5933056e5376f"
SYSTEM_FILES = {b"CCP     SYS", b"BDOS    SYS", b"HELLO   ASM"}
DEVELOPMENT_FILES = SYSTEM_FILES | {b"ASM     COM", b"BEDIT   COM"}
PASCAL_FILES = {b"CCP     SYS", b"BDOS    SYS", b"PASC    OBB", b"PINT    COM", b"PLOAD   COM", b"HELLO   PAS"}
PASCAL_LICENSE_SHA256 = "b43973504aa9b5e5a68f9ec63b98c80d0ea08de209b910e6e901a17d6d1e98f5"
LLVM_LICENSE_SHA256 = "39ea21bdf141321ce1cd7dc259236bc3e80ae7448edc3899d1e96094bd262e50"


def verified_bytes(path, expected):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError(f"Checksum mismatch for {path}")
    return data


def minimal_disk(upstream, disk_size, boot_size, block_size, directory_entries,
                 allocation_width, files=SYSTEM_FILES):
    if len(upstream) != disk_size:
        raise ValueError("Unexpected CP/M disk size")
    directory_size = directory_entries * 32
    disk = bytearray(b"\xe5") * disk_size
    disk[:boot_size] = upstream[:boot_size]
    retained = set()
    retained_blocks = set()
    for offset in range(boot_size, boot_size + directory_size, 32):
        entry = upstream[offset:offset + 32]
        name = bytes(value & 0x7f for value in entry[1:12])
        if entry[0] != 0 or name not in files:
            continue
        if name in retained:
            raise ValueError(f"Unexpected additional extent for {name!r}")
        retained.add(name)
        disk[offset:offset + 32] = entry
        for slot in range(16, 32, allocation_width):
            block = int.from_bytes(entry[slot:slot + allocation_width], "little")
            if block == 0:
                continue
            start = boot_size + block * block_size
            if start < boot_size + directory_size or start + block_size > disk_size or block in retained_blocks:
                raise ValueError(f"Invalid allocation for {name!r}: block {block}")
            retained_blocks.add(block)
            disk[start:start + block_size] = upstream[start:start + block_size]
    if retained != files:
        raise ValueError(f"Missing CP/M files: {files - retained}")
    return disk


def write_archive(path, members):
    with ZipFile(path, "w") as archive:
        for name, data in members.items():
            entry = ZipInfo(name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)


def write_new_archive(path, members):
    target = path.open("xb")
    try:
        with target:
            write_archive(target, members)
    except Exception:
        path.unlink()
        raise
