#!/usr/bin/env python3
"""Stage the pinned Microsoft sources for the original DOS build tools."""

import hashlib
from pathlib import Path
import re
import shutil
import sys
import tarfile

REVISION = "2d04cacc5322951f187bb17e017c12920ac8ebe2"
ARCHIVE_SHA256 = "a366c2528f1e3d33c85218bf02fb48cd8dd461ec36f36ca0917571c9e4231f96"
TEXT_EXTENSIONS = {
    ".ASM", ".BAT", ".C", ".H", ".INC", ".INI", ".MSG", ".PRT",
    ".SKL", ".PRO", ".INF", ".LNK", ".DEF", ".EQU",
}


def dos_text(raw):
    # Preserve original high bytes that were never converted to UTF-8.
    text = raw.decode("utf-8", "surrogateescape")
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = text.replace("\ufffd", " ").replace("\ufeff", "")
    text = re.sub(r"[\udc80-\udcff]", lambda m: bytes([ord(m[0]) - 0xdc00]).decode("cp437"), text)
    return text.replace("\n", "\r\n").encode("cp437", "replace")


def main():
    archive, guest = map(Path, sys.argv[1:])
    digest = hashlib.sha256()
    with archive.open("rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(chunk)
    if digest.hexdigest() != ARCHIVE_SHA256:
        raise SystemExit("Microsoft source archive does not match its pinned SHA-256")

    source_dir = guest / "SRC"
    source_dir.mkdir(parents=True)
    prefix = f"MS-DOS-{REVISION}/v4.0/src/"
    with tarfile.open(archive) as source:
        for member in source:
            if not member.name.startswith(prefix):
                continue
            relative = Path(member.name[len(prefix):])
            if relative.is_absolute() or ".." in relative.parts:
                raise SystemExit("Unsafe archive member")
            target = source_dir / relative
            if member.isdir():
                target.mkdir(parents=True, exist_ok=True)
            elif member.isfile():
                target.parent.mkdir(parents=True, exist_ok=True)
                with source.extractfile(member) as data, target.open("xb") as output:
                    shutil.copyfileobj(data, output)
            else:
                raise SystemExit("Unexpected non-regular archive member")

    for path in source_dir.rglob("*"):
        if path.is_file() and (path.suffix.upper() in TEXT_EXTENSIONS or path.name in {"MAKEFILE", "LOCSCR"}):
            path.write_bytes(dos_text(path.read_bytes()))

    commands = [
        "@echo off",
        "SET BAKROOT=C:",
        "SET COUNTRY=usa-ms",
        r"SET LIB=C:\SRC\TOOLS\BLD\LIB",
        r"SET INCLUDE=C:\SRC\TOOLS\BLD\INC",
        r"SET INIT=C:\SRC\TOOLS",
        r"SET PATH=C:\SRC\TOOLS",
        r"echo begin > C:\STATUS.TXT",
    ]
    for directory in ("MESSAGES", "MAPPER", "BOOT", "BIOS", "DOS", r"CMD\COMMAND"):
        commands += ["CD \\SRC\\" + directory, r"NMAKE >>C:\BUILD.LOG", "IF ERRORLEVEL 1 GOTO FAIL"]
    commands += [r"echo complete > C:\STATUS.TXT", "GOTO END", ":FAIL", r"echo failed > C:\STATUS.TXT", ":END"]
    (guest / "BUILD.BAT").write_bytes(("\r\n".join(commands) + "\r\n").encode("ascii"))


if __name__ == "__main__":
    main()
