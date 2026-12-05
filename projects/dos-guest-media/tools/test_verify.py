# SPDX-License-Identifier: BSD-3-Clause
from hashlib import sha256
import json
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

from verify import ROOT, verify


class DosToolArchiveTests(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.directory = Path(temporary.name)
        for file in ROOT.glob('*.zip'):
            shutil.copyfile(file, self.directory / file.name)
        shutil.copyfile(ROOT / 'artifacts.json', self.directory / 'artifacts.json')

    def replace_member(self, filename, member, replacement):
        path = self.directory / filename
        with ZipFile(path) as archive:
            members = {name: archive.read(name) for name in archive.namelist()}
        if replacement is None:
            del members[member]
        else:
            members[member] = replacement
        with ZipFile(path, 'w') as archive:
            for name, value in members.items():
                archive.writestr(name, value)
        data = path.read_bytes()
        manifest = self.directory / 'artifacts.json'
        artifacts = json.loads(manifest.read_text())
        artifacts[filename] = {'bytes': len(data), 'sha256': sha256(data).hexdigest()}
        manifest.write_text(json.dumps(artifacts))

    def test_published_archives(self):
        verify(self.directory)

    def test_changed_artifact_with_original_checksum(self):
        path = self.directory / 'ldebug-dos.zip'
        data = bytearray(path.read_bytes())
        data[-1] ^= 1
        path.write_bytes(data)
        with self.assertRaisesRegex(ValueError, 'ldebug-dos.zip: size or SHA-256 differs'):
            verify(self.directory)

    def test_missing_djgpp_notice_with_updated_checksum(self):
        self.replace_member('gifsicle-dos.zip', 'copying.dj', None)
        with self.assertRaisesRegex(ValueError, 'gifsicle-dos.zip: missing .*copying.dj'):
            verify(self.directory)

    def test_mismatched_wde_notice_with_updated_checksum(self):
        self.replace_member('wde-dos.zip', 'DOC/WDE/LICENSE.TXT', b'different notice')
        with self.assertRaisesRegex(ValueError, 'wde-dos.zip: notice differs from wde-source.zip'):
            verify(self.directory)

    def test_missing_build_instructions_with_updated_checksum(self):
        self.replace_member('wde-source.zip', 'Makefile', None)
        with self.assertRaisesRegex(ValueError, 'wde-source.zip: missing .*Makefile'):
            verify(self.directory)

    def test_unreviewed_binary_with_updated_checksum(self):
        self.replace_member('ldebug-dos.zip', 'EXTRA.COM', b'unreviewed')
        with self.assertRaisesRegex(ValueError, 'ldebug-dos.zip: .*unexpected .*EXTRA.COM'):
            verify(self.directory)
