# SPDX-License-Identifier: BSD-3-Clause
"""Verify the hosted DOS tool archives and their redistributable contents."""

from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parent
BINARIES = {
    'wde-dos.zip': {'BIN/WDE.COM', 'DOC/WDE/LICENSE.TXT'},
    'ldebug-dos.zip': {'bin/ldebugu.com', 'license.txt'},
    'gifsicle-dos.zip': {
        'UTIL/GIFSICLE/gifsicle.exe', 'UTIL/GIFSICLE/COPYING',
        'copying.dj', 'copying', 'copying.lib',
    },
}
SOURCES = {
    'wde-source.zip': {'Makefile', 'src/WDE.ASM', 'license.txt'},
    'gifsicle-source.zip': {
        'README.DOS', 'gifsicle-1.92.diff', 'gifsicle-1.92/Makefile',
        'gifsicle-1.92/config.h', 'gifsicle-1.92/src/gifsicle.c',
        'gifsicle-1.92/COPYING',
    },
}


def verify(directory=ROOT):
    artifacts = json.loads((directory / 'artifacts.json').read_text())
    required = BINARIES | SOURCES
    if artifacts.keys() != required.keys():
        raise ValueError('artifacts.json must list all five published archives')
    notices = {}
    for filename, members in required.items():
        data = (directory / filename).read_bytes()
        if artifacts[filename] != {'bytes': len(data), 'sha256': sha256(data).hexdigest()}:
            raise ValueError(f'{filename}: size or SHA-256 differs from artifacts.json')
        with ZipFile(BytesIO(data)) as archive:
            entries = [entry for entry in archive.infolist() if not entry.is_dir()]
            names = {entry.filename for entry in entries}
            if len(names) != len(entries):
                raise ValueError(f'{filename}: duplicate ZIP member')
            missing = members - names
            unexpected = names - members if filename in BINARIES else set()
            if missing or unexpected:
                raise ValueError(f'{filename}: missing {sorted(missing)}, unexpected {sorted(unexpected)}')
            for member in sorted(members):
                content = archive.read(member)
                if not content.strip():
                    raise ValueError(f'{filename}: empty required member {member}')
                if Path(member).name.lower() in {'license.txt', 'copying'}:
                    notices[filename, member] = content
            corrupt = archive.testzip()
            if corrupt:
                raise ValueError(f'{filename}: corrupt ZIP member {corrupt}')

    for binary, source in (
        (('wde-dos.zip', 'DOC/WDE/LICENSE.TXT'), ('wde-source.zip', 'license.txt')),
        (('gifsicle-dos.zip', 'UTIL/GIFSICLE/COPYING'), ('gifsicle-source.zip', 'gifsicle-1.92/COPYING')),
    ):
        if notices[binary] != notices[source]:
            raise ValueError(f'{binary[0]}: notice differs from {source[0]}')


if __name__ == '__main__':
    verify()
    print('Verified five hosted DOS tool archives, required members and notices.')
