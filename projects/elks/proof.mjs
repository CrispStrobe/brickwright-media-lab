#!/usr/bin/env node
/**
 * Proof: the official ELKS v0.9.2 release floppy boots on the bw-board i8086
 * machine to its acceptance screen.
 *
 * Drives bw-board's `runI8086FloppyBundle` with the exact manifest this project
 * ships (machine i8086 / PCXT8086, the fd1440-fat.img floppy slot, 80/2/18
 * geometry, the at-floppy-drive-type quirk) on a free BIOS ROM built in-process
 * (`buildBios()` — the ROM is the app's, not GPL content). It checks the kernel
 * banner, the sized floppy geometry and the root mount against the real CGA text
 * screen.
 *
 * The floppy is GPL-2. Run `fetch.sh` (the media-lab
 * CI does this with `--fetch`; both verify the image against a pinned sha256).
 * Pass --save-reopen for the keyboard, FAT12 save and fresh-boot proof.
 * If the image is absent this exits 2 (SKIP), which ci-verify records as a skip,
 * not a pass — a silent exit-0 skip would read like a pass.
 *
 * Requires a bw-board checkout. Point BW_BOARD_DIR at it (defaults to a sibling
 * ../bw-board).  Usage:  BW_BOARD_DIR=/path/to/bw-board node proof.mjs
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const bwBoard = process.env.BW_BOARD_DIR || join(here, '..', '..', '..', 'bw-board');
const manifest = JSON.parse(readFileSync(join(here, 'brickwright-media.json'), 'utf8'));

const image = process.env.ELKS_IMAGE || join(here, manifest.slots.floppy);
if (!existsSync(image)) {
    console.log(`SKIP: no ELKS image at ${manifest.slots.floppy}.`);
    console.log('Run fetch.sh first to download the pinned ELKS release floppy.');
    console.log('(the media-lab CI runs ci-verify with --fetch). Nothing to boot.');
    process.exit(2);
}

const { runI8086FloppyBundle } = await import(join(bwBoard, 'src', 'machine-media-i8086.js'));
const { buildBios } = await import(join(bwBoard, 'scripts', 'build-bios.mjs'));

const bytes = new Uint8Array(readFileSync(image));
assert.equal(createHash('sha256').update(bytes).digest('hex'), manifest.floppy.sha256,
    'The proof needs the original ELKS release floppy.');
const files = { [manifest.slots.floppy]: bytes };
const { screen, expect } = runI8086FloppyBundle(manifest, files, { romBytes: buildBios().bytes });

let ok = true;
for (const e of expect) {
    console.log(`${e.ok ? 'ok  ' : 'FAIL'} ${JSON.stringify(e.text)}`);
    ok = ok && e.ok;
}
if (!ok) {
    console.log('\n--- screen ---\n' + screen.replace(/ {2,}/g, ' ').trim().slice(0, 500));
    console.error('\nELKS media bundle did NOT reach its acceptance screen.');
    process.exit(1);
}
console.log('\nPASS — ELKS 0.9.2 booted on the bw-board i8086 machine to a mounted root filesystem.');

if (process.argv.includes('--save-reopen')) {
    const { I8086Machine, PCXT8086 } = await import(join(bwBoard, 'src', 'i8086-machine.js'));
    const { InteractiveConsole } = await import(join(bwBoard, 'src', 'interactive-console.js'));
    const { installFloppyDriveType } = await import(join(bwBoard, 'scripts', 'run-elks-program.mjs'));
    const { readFile } = await import(join(bwBoard, 'src', 'dos-fat-inject.js'));
    const romBytes = buildBios().bytes;
    const edited = bytes.slice();
    const bootBasic = disk => {
        const machine = new I8086Machine(PCXT8086);
        installFloppyDriveType(machine);
        machine.loadRom(romBytes);
        machine.chips.fdc1.insert(0, disk, manifest.floppy.geometry);
        machine.reset();
        const terminal = new InteractiveConsole(machine, {perKeySteps: 8000});
        assert.ok(terminal.waitFor('login:', 60_000_000), terminal.compact());
        terminal.sendLine('root', 3_000_000);
        assert.ok(terminal.waitFor('# ', 12_000_000), terminal.compact());
        terminal.sendLine('basic', 3_000_000);
        assert.ok(terminal.waitFor('bytes free', 25_000_000), terminal.compact());
        return terminal;
    };
    const run = terminal => {
        terminal.sendLine('RUN', 3_000_000);
        assert.ok(terminal.waitFor('42', 8_000_000), terminal.compact());
        assert.match(terminal.compact(), /RUN\s+42\s+Ok/);
    };
    const terminal = bootBasic(edited);
    terminal.sendLine('10 PRINT 6*7', 3_000_000);
    terminal.sendLine('SAVE "/bwtest.bas"', 3_000_000);
    terminal.sendLine('NEW', 3_000_000);
    terminal.sendLine('LOAD "/bwtest.bas"', 3_000_000);
    run(terminal);
    assert.match(Buffer.from(readFile(edited, 'BWTEST.BAS')).toString('ascii'), /^10 PRINT 6\*7/m);
    assert.equal(readFile(bytes, 'BWTEST.BAS'), null, 'The release image should stay unchanged.');
    const reopened = bootBasic(edited.slice());
    reopened.sendLine('LOAD "/bwtest.bas"', 3_000_000);
    run(reopened);
    console.log('PASS — ELKS BASIC saved a FAT12 listing and ran it after a fresh boot.');
}
