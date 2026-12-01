#!/usr/bin/env python3
"""Reproduce the upstream XT ROM using JWasm 2.20 and pinned assembly source."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent

# MASM and JWasm use the two interchangeable register-register CMP encodings.
# These are the eight verified offsets in the publisher's 8X build.
CMP_OFFSETS = (0x754, 0x807, 0x80C, 0xAE8, 0xECD, 0x1250, 0x15F5, 0x1F89)


def rewrite_cmp(rom, offset):
    opcode, modrm = rom[offset:offset + 2]
    if opcode != 0x3A or modrm & 0xC0 != 0xC0:
        raise ValueError(f"Unexpected comparison instruction at {offset:#06x}")
    rom[offset:offset + 2] = bytes((0x38, 0xC0 | ((modrm & 7) << 3) | ((modrm >> 3) & 7)))


def build(jwasm):
    manifest = json.loads((HERE / 'brickwright-media.json').read_text())
    source_pin = manifest['sourceArchive']
    source_zip = (HERE / source_pin['file']).read_bytes()
    if hashlib.sha256(source_zip).hexdigest() != source_pin['sha256']:
        raise ValueError("GLaBIOS source archive checksum mismatch")
    with ZipFile(io.BytesIO(source_zip)) as archive:
        source = archive.read('GLABIOS.ASM')
    year = b"COPY_YEAR\t\tEQU\t'2022-25'"
    if source.count(year) != 1:
        raise ValueError("Unexpected upstream copyright declaration")
    source = source.replace(year, year.replace(b'2022-25', b'2022-26'))
    with TemporaryDirectory() as temp_dir:
        work = Path(temp_dir)
        (work / 'GLABIOS.ASM').write_bytes(source)
        subprocess.run(
            [jwasm, '-Zm', '-bin', '-DCPU_TYPE=CPU_8088', '-DARCH_TYPE=ARCH_5160',
             "-DVER_DATE='04/06/26'", "-DVER_NUM='0.4.2'", 'GLABIOS.ASM'],
            cwd=work, check=True
        )
        rom = bytearray((work / 'GLABIOS.BIN').read_bytes())
    if len(rom) != 8192:
        raise ValueError(f"Unexpected ROM length {len(rom)}")
    for offset in CMP_OFFSETS:
        rewrite_cmp(rom, offset)
    rom[-1] = -sum(rom[:-1]) & 0xFF
    if hashlib.sha256(rom).hexdigest() != manifest['release']['sha256']:
        raise ValueError("Rebuilt ROM does not match the publisher's SHA-256")
    return rom


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('jwasm', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    rom = build(str(args.jwasm.resolve()))
    with args.output.open('xb') as f:
        f.write(rom)


if __name__ == '__main__':
    main()
