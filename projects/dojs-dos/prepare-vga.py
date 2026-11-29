#!/usr/bin/env python3
"""Build and package the source-only DOjS VGA profile from exact inputs."""
import argparse
import hashlib
import io
import json
import os
import re
import subprocess
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

PROJECT = Path(__file__).resolve().parent
COMMIT = '1f67c1a3c907c8136301138f5992b0b44e1d8574'
SOURCE_SHA256 = '564f24ab625c8671c03531b232935ecb7af692f5228bfce5a08728ac0076a7cf'
CWS_SHA256 = '6ae65336f780e54dee889b5ac865992cf72738717aff5565ef84ccba3459e141'
DJGPP_SHA256 = '4557dfb6c161d326680ae5fa71f0098ac49425a1b11b90a020b83162eb705dda'
BOOT = ('func.js', 'color.js', 'file.js')
LIBRARIES = ('mujs-1.0.5', 'allegro-4.2.2-xc-master', 'zip-0.3.5', 'ini-20220806')
STAMP = (2025, 11, 22, 0, 0, 0)


def verify(file, expected):
    if hashlib.sha256(file.read_bytes()).hexdigest() != expected:
        raise SystemExit(f'SHA-256 differs for {file.name}')


def source_allowed(path):
    relative = path.as_posix()
    if path.suffix.lower() in ('.dxe', '.exe', '.dll', '.o', '.obj', '.a', '.lib'):
        return False
    if relative == 'LICENSE' or relative in (f'jsboot/{name}' for name in BOOT):
        return True
    if path.parts[0] == 'src':
        return len(path.parts) == 2 and path.suffix in ('.c', '.h') and not path.name.startswith(
            ('3dfx', 'glide', 'watt', 'socket', 'vgm')
        )
    if path.parts[0] == '3rdparty' and len(path.parts) >= 3 and path.parts[1] in LIBRARIES:
        return not any(part.lower() in ('examples', 'demo', 'tests') for part in path.parts[2:])
    return False


def unpack_source(archive, root):
    prefix = f'DOjS-{COMMIT}/'
    with ZipFile(archive) as upstream:
        for item in upstream.infolist():
            if item.is_dir() or not item.filename.startswith(prefix):
                continue
            relative = Path(item.filename.removeprefix(prefix))
            if relative.is_absolute() or '..' in relative.parts or not source_allowed(relative):
                continue
            target = root / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(upstream.read(item))
    (root / 'Makefile.vga').write_bytes((PROJECT / 'Makefile.vga').read_bytes())
    with (PROJECT / 'vga.patch').open('rb') as patch:
        subprocess.run(['patch', '-p1'], stdin=patch, cwd=root, check=True)


def zip_files(path, members):
    with ZipFile(path, 'w') as output:
        for name, data in sorted(members.items()):
            output.writestr(ZipInfo(name, STAMP), data, compress_type=ZIP_DEFLATED, compresslevel=9)


def package(output, executable, sources, cwsdpmi_archive, djgpp_archive):
    boot = io.BytesIO()
    zip_files(boot, {f'jsboot/{name}': sources[f'jsboot/{name}'] for name in BOOT})
    notices = io.BytesIO()
    miniz = sources['3rdparty/zip-0.3.5/src/miniz.h']
    miniz_notices = [comment for comment in re.findall(rb'/\*.*?\*/', miniz, re.S)
                     if b'Permission is hereby granted' in comment or b'This is free and unencumbered' in comment]
    zip_files(notices, {
        'Allegro-LICENSE.html': sources['3rdparty/allegro-4.2.2-xc-master/docs/html/license.html'],
        'Allegro-fork-readme.md': sources['3rdparty/allegro-4.2.2-xc-master/readme.md'],
        'Blurhash-LICENSE.txt': sources['src/blurhash.c'].split(b'*/', 1)[0][2:].strip() + b'\n',
        'INI-LICENSE.txt': sources['3rdparty/ini-20220806/LICENSE'],
        'MuJS-COPYING.txt': sources['3rdparty/mujs-1.0.5/COPYING'],
        'zip-LICENSE.txt': sources['3rdparty/zip-0.3.5/LICENSE.txt'],
        'miniz-LICENSE.txt': b'\n\n'.join(miniz_notices) + b'\n',
        'COPYING3': (PROJECT / 'notices/GCC-COPYING3').read_bytes(),
        'COPYING.RUNTIME': (PROJECT / 'notices/GCC-COPYING.RUNTIME').read_bytes(),
    })
    members = {
        'dojs.exe': executable,
        'JSBOOT.ZIP': boot.getvalue(),
        'LICENSE': sources['LICENSE'],
        'COMPONENTS.TXT': (PROJECT / 'COMPONENTS.TXT').read_bytes(),
        'THIRDPARTY.ZIP': notices.getvalue(),
    }
    with ZipFile(cwsdpmi_archive) as cws, ZipFile(djgpp_archive) as djgpp:
        members['CWSDPMI.EXE'] = cws.read('BIN/CWSDPR0.EXE')
        members['COPYING.CWS'] = cws.read('DOC/CWSDPMI/COPYING.CWS')
        members['COPYING.DJ'] = djgpp.read('copying.dj')
        members['COPYING.LIB'] = djgpp.read('copying.lib')
        members['COPYING.GPL'] = djgpp.read('copying')
    zip_files(output / 'dojs-vga.zip', members)
    zip_files(output / 'dojs-vga-source.zip', sources)

    entries = {}
    for name in ('dojs-vga.zip', 'dojs-vga-source.zip'):
        data = (output / name).read_bytes()
        entries[name] = {'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()}
    (output / 'vga-artifacts.json').write_text(json.dumps(entries, indent=2) + '\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('upstream_source', type=Path)
    parser.add_argument('cwsdpmi', type=Path)
    parser.add_argument('djgpp', type=Path, help='original DJGPP 2.05 djdev205.zip')
    parser.add_argument('output', type=Path)
    parser.add_argument('--jobs', default='4')
    args = parser.parse_args()
    for filename, checksum in (
        (args.upstream_source, SOURCE_SHA256), (args.cwsdpmi, CWS_SHA256), (args.djgpp, DJGPP_SHA256)
    ):
        verify(filename, checksum)

    args.output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='dojs-vga-') as directory:
        work = Path(directory)
        unpack_source(args.upstream_source, work)
        sources = {p.relative_to(work).as_posix(): p.read_bytes() for p in work.rglob('*') if p.is_file()}
        environment = dict(os.environ, SOURCE_DATE_EPOCH='1763769600')
        subprocess.run(['gmake', f'-j{args.jobs}', '-f', 'Makefile.vga'], cwd=work, check=True, env=environment)
        package(args.output, (work / 'dojs.exe').read_bytes(), sources, args.cwsdpmi, args.djgpp)


if __name__ == '__main__':
    main()
