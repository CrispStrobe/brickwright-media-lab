#!/usr/bin/env python3
"""Recreate the reviewed browser artifacts from their exact publisher files."""
import hashlib
import json
import struct
import sys
from pathlib import Path
from zipfile import ZIP_STORED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parent
INPUTS = {
    'freedos14.zip': '45b1fa7c52dd996c3bfa5e352ffcd410781b952a6ad629f15a4c9ec4bbaefc5a',
    'kernel.zip': '43ed55fec6e795bb24e658302c7fae9eec9eb8dfeaba15734317b3f8302706d6',
    'freecom.zip': '3a7cfa03cce242031926cd67b69e1fd030d1c27127885d927629945f3137b6f0',
    'sqlite.zip': '5719e6d077291b6838cc1662e3c1a62510c5fbc04a26c6e339cbec16f5a8cb90',
    'djgpp205.zip': '4557dfb6c161d326680ae5fa71f0098ac49425a1b11b90a020b83162eb705dda',
    'cwsdpmi.zip': '6ae65336f780e54dee889b5ac865992cf72738717aff5565ef84ccba3459e141',
    'cutemouse.zip': '1d7f04687bafe20d9313db56d15c9df870c055dc63548aa91488e13dd741d50e',
    'tpasm.zip': '09158e0b7b32b5b3e92e382e6bdc0c689de1da0085a77b04f334ab41cc5d5301',
    'tpasm-source.zip': '511798fac2307764d0cc4fa83aff59628f26b2fecb676c28b73164b56c013021',
    'grafx2.zip': '31c678629ca647a951decda1aa3b39337dd1c9bc40270c2de778b001bb0d8096',
}


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def directory_entry(name, cluster, size=0, kind=0x20):
    base, _, suffix = name.partition('.')
    entry = bytearray(32)
    entry[:11] = (base.ljust(8) + suffix.ljust(3)).encode('ascii')
    entry[11] = kind
    struct.pack_into('<HI', entry, 26, cluster, size)
    return entry


def boot_floppy(original, kernel, shell, *, startup=b"@ECHO OFF\r\n", root_files=()):
    """Keep the reviewed FreeDOS FAT boot sector and construct a minimal filesystem."""
    sector_size = 512
    sectors_per_cluster = original[13]
    reserved, copies, root_count = struct.unpack_from('<HBH', original, 14)
    fat_sectors = struct.unpack_from('<H', original, 22)[0]
    assert len(original) in (720 * 1024, 1200 * 1024) and original[510:512] == b'\x55\xaa'
    assert sector_size == struct.unpack_from('<H', original, 11)[0] and copies == 2
    assert kernel in original and shell in original, 'floppy and source packages differ'
    block_size = sector_size * sectors_per_cluster
    output = bytearray(len(original))
    output[:reserved * sector_size] = original[:reserved * sector_size]
    fat_offset = reserved * sector_size
    fat_length = fat_sectors * sector_size
    root_offset = fat_offset + copies * fat_length
    data_offset = root_offset + (root_count * 32 + 511) // 512 * 512
    fat = bytearray(fat_length)
    fat[:3] = bytes((original[21], 255, 255))
    next_cluster = 2

    def store(data):
        nonlocal next_cluster
        start = next_cluster
        count = max(1, (len(data) + block_size - 1) // block_size)
        next_cluster += count
        for cluster in range(start, next_cluster):
            offset = cluster + cluster // 2
            word = int.from_bytes(fat[offset:offset + 2], 'little')
            following = 0xfff if cluster == next_cluster - 1 else cluster + 1
            word = (word & 15) | following << 4 if cluster & 1 else (word & 0xf000) | following
            fat[offset:offset + 2] = word.to_bytes(2, 'little')
        offset = data_offset + (start - 2) * block_size
        output[offset:offset + len(data)] = data
        return start, offset

    kernel_cluster, _ = store(kernel)
    freedos_cluster, freedos_at = store(b'')
    bin_cluster, bin_at = store(b'')
    shell_cluster, _ = store(shell)
    # Explicit startup avoids FreeCOM prompting for date and time before A:>.
    config = b'SHELL=\\FREEDOS\\BIN\\COMMAND.COM \\FREEDOS\\BIN /E:2048 /P=\\FDAUTO.BAT\r\n'
    config_cluster, _ = store(config)
    startup_cluster, _ = store(startup)
    root = [
        directory_entry('KERNEL.SYS', kernel_cluster, len(kernel)),
        directory_entry('FREEDOS', freedos_cluster, kind=0x10),
        directory_entry('FDCONFIG.SYS', config_cluster, len(config)),
        directory_entry('FDAUTO.BAT', startup_cluster, len(startup)),
    ]
    for name, data in root_files:
        cluster, _ = store(data)
        root.append(directory_entry(name, cluster, len(data)))
    # Dot entries need raw short names because the normal name formatter
    # interprets their leading period as an extension separator.
    def directory(at, own, parent, child):
        entries = [directory_entry('', own, kind=0x10), directory_entry('', parent, kind=0x10), child]
        entries[0][0] = entries[1][0] = ord('.')
        entries[1][1] = ord('.')
        output[at:at + 96] = b''.join(entries)

    directory(freedos_at, freedos_cluster, 0, directory_entry('BIN', bin_cluster, kind=0x10))
    directory(bin_at, bin_cluster, freedos_cluster, directory_entry('COMMAND.COM', shell_cluster, len(shell)))
    output[root_offset:root_offset + len(root) * 32] = b''.join(root)
    for index in range(copies):
        start = fat_offset + index * fat_length
        output[start:start + fat_length] = fat
    return output


def write_zip(path, archive, names):
    with ZipFile(path, 'w', compression=ZIP_STORED) as output:
        for name in names:
            output.writestr(ZipInfo(name), archive.read(name))


def main():
    import_dir = Path(sys.argv[1])
    output = Path(sys.argv[2]) if len(sys.argv) == 3 else ROOT
    output.mkdir(parents=True, exist_ok=True)
    for name, digest in INPUTS.items():
        if sha256((import_dir / name).read_bytes()) != digest:
            raise SystemExit(f'checksum differs: {name}')
    with ZipFile(import_dir / 'freedos14.zip') as floppy, ZipFile(import_dir / 'kernel.zip') as kernel, \
            ZipFile(import_dir / 'freecom.zip') as freecom:
        boot_files = kernel.read('BIN/KERNL86.SYS'), freecom.read('BIN/COMMAND.COM')
        for size, member in [(720, '720k/x86BOOT.img'), (1200, '120m/x86BOOT.img')]:
            disk = boot_floppy(floppy.read(member), *boot_files)
            (output / f'freedos-{size}.img').write_bytes(disk)
        for name, archive in [('kernel', kernel), ('freecom', freecom)]:
            (output / f'{name}-source.zip').write_bytes(archive.read(f'SOURCE/{name.upper()}/SOURCES.ZIP'))
    with ZipFile(import_dir / 'sqlite.zip') as sqlite:
        write_zip(output / 'sqlite-dos.zip', sqlite, ['DEVEL/SQLITE/SQLITE3.EXE', 'DEVEL/SQLITE/LICENSE.md', 'DEVEL/SQLITE/notes.txt'])
        (output / 'sqlite-source.zip').write_bytes(sqlite.read('SOURCE/SQLITE/SOURCES.ZIP'))
    with ZipFile(import_dir / 'djgpp205.zip') as djgpp:
        write_zip(output / 'emu387.zip', djgpp, ['bin/emu387.dxe', 'copying.dj', 'copying', 'copying.lib'])
    with ZipFile(import_dir / 'tpasm.zip') as tpasm, ZipFile(import_dir / 'cwsdpmi.zip') as cwsdpmi:
        folder = 'tpasm-1.12-dos/'
        if tpasm.read(folder + 'CWSDPMI.EXE') != cwsdpmi.read('BIN/CWSDPR0.EXE'):
            raise SystemExit('TPASM extender differs from the source-accompanied package')
        write_zip(output / 'tpasm-dos.zip', tpasm,
                  [folder + name for name in ('tpasm.exe', 'CWSDPMI.EXE', 'LICENSE.TXT', 'MANUAL.TXT')])
    for name in ('cwsdpmi.zip', 'cutemouse.zip', 'tpasm-source.zip', 'grafx2.zip'):
        (output / name).write_bytes((import_dir / name).read_bytes())
    names = ('freedos-720.img', 'freedos-1200.img', 'kernel-source.zip', 'freecom-source.zip', 'sqlite-dos.zip',
             'sqlite-source.zip', 'emu387.zip', 'cwsdpmi.zip', 'cutemouse.zip', 'tpasm-dos.zip',
             'tpasm-source.zip', 'grafx2.zip')
    manifest = {}
    for name in names:
        data = (output / name).read_bytes()
        manifest[name] = {'bytes': len(data), 'sha256': sha256(data)}
    (output / 'artifacts.json').write_text(json.dumps(manifest, indent=2) + '\n')


if __name__ == '__main__':
    main()
