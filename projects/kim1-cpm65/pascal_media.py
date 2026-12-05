# SPDX-License-Identifier: MIT
"""Verified runtime notices and common boot-tape encoding for Pascal-M."""

from minimal_disk import LLVM_LICENSE_SHA256, verified_bytes

RUNTIME_NOTICES = {
    "LLVM-MOS-LICENSE": LLVM_LICENSE_SHA256,
    "COMPILER-RT-LICENSE": "1a8f1058753f1ba890de984e48f0242a3a5c29a6a8f2ed9fd813f36985387e8d",
    "COMPILER-RT-CREDITS": "a9901f47a089da41e4690682d00ce4cedaa2baf41fedbe79beee366d43ac2461",
}


def runtime_notices(directory):
    return {name: verified_bytes(directory / name, digest)
            for name, digest in RUNTIME_NOTICES.items()}


def paper_tape(boot):
    rows = []
    for offset in range(0, len(boot), 24):
        row = boot[offset:offset + 24]
        packet = bytes([len(row)]) + (0x0200 + offset).to_bytes(2, "big") + row
        rows.append(b";" + (packet + sum(packet).to_bytes(2, "big")).hex().upper().encode() + b"\n")
    count = len(rows)
    rows.append(f";00{count:04X}{sum(count.to_bytes(2, 'big')):04X}\n".encode())
    return b"".join(rows)
