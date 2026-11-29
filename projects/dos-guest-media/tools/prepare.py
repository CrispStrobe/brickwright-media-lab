# SPDX-License-Identifier: BSD-3-Clause
"""Prepare the pinned 386 DOS tools, with the source and notices for each."""
import hashlib
import json
import sys
from io import BytesIO
from pathlib import Path
from zipfile import ZIP_STORED, ZipFile, ZipInfo

INPUTS = {
    'wde.zip': 'fde5e1469b3bf7c4aa70b4a91e620bbb9c512425075063752eaf923a8626f353',
    'ldebug10.zip': '3a44acb4559fec4c65abe9b3971f487d3e18305543975af907e0894a31448821',
    'gifsicle.zip': 'c4e3b58aa8cfce6c71784a46ce121a1de0e22420efff769b5c01a3dc1a4f6485',
    'emu387.zip': 'b979185a3628c15c65f72c7d078c45b0d7542af9bbdc3dff090b4f2223c895fc',
}


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def write_zip(path, *sources):
    with ZipFile(path, 'w', compression=ZIP_STORED) as output:
        for archive, names in sources:
            for name in names:
                output.writestr(ZipInfo(name), archive.read(name))


def main(input_dir, output):
    inputs = {name: (input_dir / name).read_bytes() for name in INPUTS}
    for name, data in inputs.items():
        if sha256(data) != INPUTS[name]:
            raise SystemExit(f'checksum differs: {name}')
    output.mkdir(parents=True, exist_ok=True)
    with ZipFile(BytesIO(inputs['wde.zip'])) as archive:
        write_zip(output / 'wde-dos.zip', (archive, ['BIN/WDE.COM', 'DOC/WDE/LICENSE.TXT']))
        (output / 'wde-source.zip').write_bytes(archive.read('SOURCE/WDE/SOURCES.ZIP'))
    with ZipFile(BytesIO(inputs['ldebug10.zip'])) as archive:
        write_zip(output / 'ldebug-dos.zip', (archive, ['bin/ldebugu.com', 'license.txt']))
    with ZipFile(BytesIO(inputs['gifsicle.zip'])) as archive, ZipFile(BytesIO(inputs['emu387.zip'])) as runtime:
        names = ['UTIL/GIFSICLE/gifsicle.exe', 'UTIL/GIFSICLE/COPYING']
        write_zip(output / 'gifsicle-dos.zip', (archive, names), (runtime, ['copying.dj', 'copying', 'copying.lib']))
        with ZipFile(BytesIO(archive.read('SOURCE/GIFSICLE/SOURCES.ZIP'))) as sources:
            # The DOS executable builds from src/ and include/. Omit artwork
            # and test fixtures whose individual provenance is unnecessary.
            selected = [name for name in sources.namelist() if not name.endswith('/')
                        and '/test/' not in name and not name.endswith('.gif')]
            write_zip(output / 'gifsicle-source.zip', (sources, selected))
    names = ('wde-dos.zip', 'wde-source.zip', 'ldebug-dos.zip', 'gifsicle-dos.zip', 'gifsicle-source.zip')
    manifest = {}
    for name in names:
        data = (output / name).read_bytes()
        manifest[name] = {'bytes': len(data), 'sha256': sha256(data)}
    (output / 'artifacts.json').write_text(json.dumps(manifest, indent=2) + '\n')


if __name__ == '__main__':
    main(Path(sys.argv[1]), Path(sys.argv[2]))
