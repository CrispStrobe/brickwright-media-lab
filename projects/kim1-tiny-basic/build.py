#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-only
"""Assemble the pinned Corsham Tiny BASIC source for Brickwright's plain KIM-1."""

import argparse
import os
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo

REVISION = "992fa916f20551cfd1f36877252291355ee73528"
SOURCES = ("mytb.asm", "support.asm", "IL.inc", "basic.il")
REPLACEMENTS = Path(__file__).with_name("kim1-routines.asm")


def replace_section(source, start, end, replacement):
    first = source.index(start)
    last = source.index(end, first)
    return source[:first] + replacement + "\n" + source[last:]


def translate(source, filename):
    result = []
    parameters = []
    for line in source.splitlines():
        # Keep strings intact even when they contain a semicolon.
        pieces = re.split(r"""("[^"]*"|'[^']*')""", line)
        for index in range(0, len(pieces), 2):
            if ";" in pieces[index]:
                pieces[index] = pieces[index].split(";", 1)[0]
                pieces = pieces[:index + 1]
                break
        statement = "".join(pieces).rstrip()
        if not statement:
            continue
        match = re.match(r"^(\S+)?\s+([a-zA-Z]+)\b\s*(.*)$", statement)
        if not match or statement.endswith(":"):
            result.append(statement)
            continue
        label, opcode, operand = match.groups()
        spelling = opcode
        opcode = opcode.lower()

        if opcode == "equ":
            result.append(f"{label} = {operand}")
            continue
        if opcode == "org":
            result.append(f"* = {operand}")
            continue
        if opcode in ("code", "bss", "end", "list", "nolist"):
            continue
        if opcode == "macro":
            parameters = [name.strip() for name in operand.split(",") if name.strip()]
            result.append(f"{label} .macro {operand}")
            continue
        if opcode in ("if", "else", "endif", "include", "endm"):
            if opcode == "endm":
                parameters = []
            opcode = ".endmacro" if opcode == "endm" else f".{opcode}"
        elif opcode == "ds":
            opcode, operand = ".fill", f"{operand}, ?"
        elif opcode == "db":
            opcode = ".text"
            if operand == "(addr-*)-1":
                operand = "((addr-*)-1)&$ff"
        elif opcode == "dw":
            opcode = ".word"
        elif filename == "basic.il":
            opcode = f"#{spelling}"

        for parameter in parameters:
            operand = re.sub(r"\b" + parameter + r"\b", lambda _: "\\" + parameter, operand)
        result.append(f"{label.rstrip(':') + ':' if label else ''}\t{opcode}\t{operand}")
    return "\n".join(result) + "\n"


def build(upstream, output, source_zip):
    revision = subprocess.check_output(["git", "-C", upstream, "rev-parse", "HEAD"], text=True).strip()
    if revision != REVISION:
        raise ValueError("Use the pinned Corsham Tiny BASIC source revision")
    text = {name: subprocess.check_output(["git", "-C", upstream, "show", f"{REVISION}:{name}"],
                                         text=True) for name in SOURCES}
    main = text["mytb.asm"]
    for option, flag in {"KIM": "TRUE", "XKIM": "FALSE", "DISK_ACCESS": "FALSE"}.items():
        main, count = re.subn(rf"(?m)^({option}\s+equ\s+)\w+", rf"\g<1>{flag}", main)
        if count != 1:
            raise ValueError(f"Expected one definition of {option}")
    routines = REPLACEMENTS.read_text().split("\n; ----\n")
    if len(routines) != 3:
        raise ValueError("Expected compare, divide and inline printing routines")
    main = replace_section(main, "iCMPRnoteq\tlda", "iCMPcom\t\tora", routines[0])
    main = replace_section(main, "iDIV\t\tjsr", "divby0\t\tldx", routines[1])
    text["mytb.asm"] = main
    text["support.asm"] = replace_section(text["support.asm"], "puts\t\tsty", "\tendif", routines[2])
    with TemporaryDirectory() as directory:
        root = Path(directory)
        for name, source in text.items():
            header = ("; Bob Applegate's Corsham Technologies Tiny BASIC, adapted for Brickwright.\n"
                      f"; Upstream revision {REVISION}. Licensed under GNU GPL version 3.\n"
                      "; Media Lab port and replacement routines dated 2026-11-29.\n")
            (root / name).write_text(header + translate(source, name))
        if source_zip:
            with ZipFile(source_zip, "w") as archive:
                for name in SOURCES:
                    archive.writestr(ZipInfo(name), (root / name).read_bytes())
                for name in ("COPYING", "build.py", REPLACEMENTS.name):
                    archive.writestr(ZipInfo(name), REPLACEMENTS.with_name(name).read_bytes())
        subprocess.run([os.environ.get("TASS64") or "64tass", "--case-sensitive", "--m6502", "--nostart", "-o", output.resolve(), "mytb.asm"],
                       cwd=root, check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("upstream", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--source", type=Path, help="also write the corresponding source ZIP")
    args = parser.parse_args()
    build(args.upstream.resolve(), args.output, args.source)
