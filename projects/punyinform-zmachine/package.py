#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Reproduce the exact distribution ZIP for the Z-machine lesson."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import zipfile

PROJECT = Path(__file__).resolve().parent
MEMBERS = {
    "RELAY.Z5": "relay-room.z5",
    "RELAY.INF": "relay-room.inf",
    "LICGAME.TXT": "LICENSE",
    "LICPUNY.TXT": "LICENSE.punyinform",
}


def package():
    output = io.BytesIO()
    with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_STORED) as archive:
        for member, source in MEMBERS.items():
            entry = zipfile.ZipInfo(member)
            entry.create_system = 0
            entry.external_attr = 0x20
            archive.writestr(entry, (PROJECT / source).read_bytes())
    return output.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    archive = package()
    digest = hashlib.sha256(archive).hexdigest()
    if args.check:
        descriptor = json.loads((PROJECT / "brickwright-media.json").read_text())["slots"]["package"]
        published = (PROJECT / descriptor["url"]).read_bytes()
        if descriptor["size"] != len(archive) or descriptor["sha256"] != digest or published != archive:
            raise SystemExit("Relay Room ZIP differs from the published package")
    else:
        (PROJECT / "relay-room.zip").write_bytes(archive)
    print(f"Relay Room ZIP: {len(archive)} bytes, SHA-256 {digest}")


if __name__ == "__main__":
    main()
