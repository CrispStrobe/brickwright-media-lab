// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const read = name => readFileSync(new URL(name, import.meta.url));
const board = process.env.BW_BOARD_DIR || fileURLToPath(new URL('../../../bw-board/', import.meta.url));
const load = name => import(pathToFileURL(resolve(board, name)));
const {runI8086FloppyBundle} = await load('src/machine-media-i8086.js');
const {buildBios} = await load('scripts/build-bios.mjs');
const {InteractiveConsole} = await load('src/interactive-console.js');
const {readFile} = await load('src/dos-fat-inject.js');
const manifest = JSON.parse(read('brickwright-media.json'));
const slot = manifest.slots.floppy;
const image = read(slot.url);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
assert.equal(digest(image), slot.sha256, slot.url);
const romBytes = buildBios().bytes;

function boot(disk, expected) {
    const {machine, screen, expect} = runI8086FloppyBundle({
        ...manifest, slots: {floppy: slot.url}, expect: [`GW-BASIC RESULT ${expected}`, 'Ok']
    }, {[slot.url]: Uint8Array.from(disk)}, {romBytes});
    assert.ok(expect.every(item => item.ok), screen);
    const terminal = new InteractiveConsole(machine, {perKeySteps: 15_000});
    const rows = () => terminal.screen().match(/.{80}/g).map(row => row.trim()).filter(Boolean);
    const atBasic = output => /^Ok$/i.test(output.at(-1));
    const atDos = output => /^A:\\>$/i.test(output.at(-1));
    function waitFor(test, label) {
        for (let steps = 0; steps < 8_000_000; steps += 50_000) {
            if (test(rows())) return;
            terminal.spin(50_000);
        }
        assert.fail(`${label}:\n${rows().join('\n')}`);
    }
    function send(line) {
        assert.deepEqual(terminal.type(`${line}\n`), []);
    }
    return {
        snapshot: () => Buffer.from(machine.chips.fdc1.drives[0].image),
        edit() {
            send('20 for i=1 to 7');
            send('list 20');
            waitFor(output => atBasic(output) && output.some(row => /^20 FOR I=1 TO 7$/.test(row)), 'list edited line 20');
            send('run');
            waitFor(output => atBasic(output) && output.some(row => /^GW-BASIC RESULT +140$/i.test(row)), 'rerun the edit');
        },
        save() {
            send('save "PROG.BAS",a');
            waitFor(output => atBasic(output) && output.some(row => /^save "PROG\.BAS",a$/i.test(row)), 'save listing');
        },
        quit() {
            send('system');
            waitFor(atDos, 'return to FreeCOM');
        },
        eraseResult() {
            send('del result.txt');
            waitFor(output => atDos(output) && output.some(row => /^A:\\>del result\.txt$/i.test(row)), 'erase old result');
        }
    };
}

const session = boot(image, 91);
session.edit();
session.save();
const listing = Buffer.from(readFile(session.snapshot(), 'PROG.BAS')).toString('ascii').split('\x1a')[0];
assert.match(listing, /^20 FOR I=1 TO 7\r?$/im, 'ASCII save contains the edited line');
assert.match(listing, /^60 PRINT #1,\s*S\r?$/im, 'edits preserve the result-writing statement');
session.quit();
assert.equal(Buffer.from(readFile(session.snapshot(), 'RESULT.TXT')).toString('ascii').split('\x1a')[0].trim(), '140');

session.eraseResult();
const exported = session.snapshot();
assert.equal(readFile(exported, 'RESULT.TXT'), null, 'the cold boot must recreate the result');
const reopened = boot(exported, 140);
const result = Buffer.from(readFile(reopened.snapshot(), 'RESULT.TXT'));
assert.equal(result.toString('ascii').split('\x1a')[0].trim(), '140');
assert.equal(digest(image), slot.sha256, 'the original floppy is unchanged');
console.log('PC/XT ran GW-BASIC, saved a keyboard edit, and regenerated result 140 from the saved listing after a cold boot.');
