// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const at = name => new URL(name, import.meta.url);
const manifest = JSON.parse(readFileSync(at('brickwright-media.json')));
const image = readFileSync(process.env.ELKS_IMAGE || at(manifest.slots.floppy));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
assert.equal(digest(image), manifest.floppy.sha256, 'original ELKS floppy');

const board = process.env.BW_BOARD_DIR || fileURLToPath(at('../../../bw-board/'));
const load = name => import(pathToFileURL(resolve(board, name)));
const {buildBios} = await load('scripts/build-bios.mjs');
const {appendBootopts, installFloppyDriveType} = await load('scripts/run-elks-program.mjs');
const {I8086Machine, PCXT8086} = await load('src/i8086-machine.js');
const {InteractiveConsole} = await load('src/interactive-console.js');
const {injectFile, readFile} = await load('src/dos-fat-inject.js');

const listing = [
    '10 REM Original Brickwright example',
    '20 PRINT "Tiles across?"',
    '30 INPUT A',
    '40 PRINT "Total tiles: ";A*7',
    ''
].join('\n');
const edit = '40 PRINT "Total tiles: ";A*8';
let working = appendBootopts(Uint8Array.from(image), 'init=/bin/sh /bwstart');
for (const [file, text] of [
    ['BWSTART', '/bin/basic /bwrun.bas\nexec /bin/sh -i\n'],
    ['BWRUN.BAS', 'LOAD "/lesson.bas"\nRUN\n'],
    ['LESSON.BAS', listing]
]) working = injectFile(working, file, Buffer.from(text, 'ascii'));
const rom = buildBios().bytes;

function boot(disk) {
    const machine = new I8086Machine(PCXT8086);
    installFloppyDriveType(machine);
    machine.loadRom(rom);
    machine.chips.fdc1.insert(0, disk, manifest.floppy.geometry);
    machine.reset();
    const terminal = new InteractiveConsole(machine, {perKeySteps: 12_000});
    const rows = () => terminal.screen().match(/.{80}/g).map(row => row.trim()).filter(Boolean);
    function waitFor(test, label, limit = 12_000_000) {
        for (let steps = 0; steps < limit; steps += 100_000) {
            if (test(rows())) return;
            terminal.spin(100_000);
        }
        assert.fail(`${label}:\n${rows().join('\n')}`);
    }
    function send(line) {
        assert.deepEqual(terminal.type(`${line}\n`), []);
    }
    waitFor(lines => lines.some(line => line.includes('Tiles across?')), 'BASIC lesson ran at boot', 70_000_000);
    return {
        answer(input, result) {
            send(input);
            waitFor(lines => lines.at(-1) === 'Ok' && lines.includes(`Total tiles: ${result}`), `BASIC result ${result}`);
        },
        editAndSync() {
            send(edit);
            send('SAVE "/lesson.bas"');
            waitFor(lines => lines.at(-1) === 'Ok' && lines.some(row => row.includes('SAVE "/lesson.bas"')), 'save edited listing');
        }
    };
}

const fresh = boot(working);
fresh.answer('6', 42);
fresh.editAndSync();
const exported = working.slice();
const saved = Buffer.from(readFile(exported, 'LESSON.BAS')).toString('ascii');
assert.match(saved, /^30 INPUT A\r?$/m);
assert.match(saved, /^40 PRINT "Total tiles: "\s*;\s*A\s*\*\s*8\r?$/m);
assert.equal(digest(image), manifest.floppy.sha256, 'the upstream media is pristine');

const reopened = boot(exported);
reopened.answer('6', 48);
console.log('ELKS BASIC autoran the lesson, accepted input, and ran the guest-saved edit after a cold boot.');
