// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const fromProject = name => readFileSync(new URL(name, import.meta.url));
function verified(bytes, expected, label) {
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, `${label} SHA-256`);
    return bytes;
}

const {reader, packer, starterSha256} = JSON.parse(fromProject('brickwright-media.json'));
for (const ref of [reader, packer]) verified(fromProject(ref.file), ref.sha256, ref.file);
const member = name => execFileSync('unzip', ['-p', fileURLToPath(new URL(reader.file, import.meta.url)), name]);
const executable = member('amb.com');
const notice = member('amb.txt');
assert.match(notice.toString('ascii'), /Permission is hereby granted/i);
const starter = verified(fromProject('manual.amb'), starterSha256, 'starter book');
const floppy = JSON.parse(fromProject('../dos-guest-media/brickwright-media.json')).slots.floppy;
const pristine = verified(fromProject(`../dos-guest-media/${floppy.url}`), floppy.sha256, 'FreeDOS XT floppy');

const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const load = file => import(pathToFileURL(resolve(board, file)));
const {buildBios} = await load('scripts/build-bios.mjs');
const {runI8086FloppyBundle} = await load('src/machine-media-i8086.js');
const {injectFile} = await load('src/dos-fat-inject.js');
const {InteractiveConsole} = await load('src/interactive-console.js');
const romBytes = buildBios().bytes;

const workspace = mkdtempSync(join(tmpdir(), 'bw-ambpack-'));
let edited;
try {
    execFileSync('tar', ['-xf', fileURLToPath(new URL(packer.file, import.meta.url)), '-C', workspace]);
    execFileSync('make', ['-C', join(workspace, 'ambpack-20250826')]);
    const ambpack = join(workspace, 'ambpack-20250826', 'ambpack');
    const book = join(workspace, 'book');
    cpSync(new URL('book/', import.meta.url), book, {recursive: true});
    const article = join(book, 'disks.ama');
    const original = readFileSync(article, 'ascii');
    assert.match(original, /^%hFloppy Workshop\n/);
    writeFileSync(article, original.replace('Floppy Workshop', 'Rebuilt Disk Manual'));
    const output = join(workspace, 'edited.amb');
    execFileSync(ambpack, ['c', book, output]);
    execFileSync(ambpack, ['t', output]);
    edited = readFileSync(output);
    assert.ok(edited.length > 0 && edited.length <= 64 * 1024, 'book fits the lesson limit');
} finally {
    rmSync(workspace, {recursive: true, force: true});
}

function verifyNavigation(book, heading) {
    let disk = Uint8Array.from(pristine);
    for (const [name, bytes] of [['AMB.COM', executable], ['AMB.TXT', notice], ['MANUAL.AMB', book]]) {
        disk = injectFile(disk, name, bytes);
    }
    const {machine} = runI8086FloppyBundle({
        machine: 'i8086', machineConfig: 'PCXT8086',
        slots: {floppy: floppy.url}, floppy: {geometry: floppy.geometry}
    }, {[floppy.url]: disk}, {romBytes});
    const terminal = new InteractiveConsole(machine, {perKeySteps: 15_000});
    const screen = () => terminal.screen().match(/.{80}/g).map(row => row.trim()).filter(Boolean).join('\n');
    function waitFor(expected, label) {
        for (let tries = 0; tries < 250; tries++) {
            const text = screen();
            if (expected.test(text)) return text;
            terminal.spin(100_000);
        }
        assert.fail(`${heading}: ${label}\n${screen()}`);
    }
    const prompt = /(?:^|\n)A:\\>$/i;
    waitFor(prompt, 'cold boot prompt');
    assert.deepEqual(terminal.type('amb manual.amb\n'), []);
    const index = /\[index\][\s\S]*Disks and saved work[\s\S]*Choosing an execution path/;
    waitFor(index, 'index');
    terminal.tap(0x0f); // Tab selects the first link.
    terminal.tap(0x1c); // Enter follows it.
    // The title and body are drawn separately. Wait through the last article
    // link before sending the next key, even if the new heading is visible.
    const article = new RegExp(`\\[disks\\][\\s\\S]*${heading}[\\s\\S]*Drive A: is the guest floppy[\\s\\S]*Return to Machine Notes`);
    waitFor(article, 'linked article');
    terminal.tap(0x01); // Escape returns to the index.
    waitFor(index, 'returned to index');
    terminal.tap(0x01);
    waitFor(/PRESS ESC AGAIN TO QUIT/, 'quit confirmation');
    terminal.tap(0x01);
    waitFor(prompt, 'returned to DOS');
    console.log(`FreeDOS XT: navigated to "${heading}", returned to the index and exited to DOS.`);
}

verifyNavigation(starter, 'Floppy Workshop');
verifyNavigation(edited, 'Rebuilt Disk Manual');
