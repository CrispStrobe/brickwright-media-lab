// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const json = url => JSON.parse(readFileSync(url));
function verified(url, sha256) {
    const bytes = readFileSync(url);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, url.pathname);
    return bytes;
}

export async function verifyInteractiveForth(project, banner) {
    const manifest = json(new URL('brickwright-media.json', project));
    const {file, sha256} = manifest.slots.com;
    const executable = verified(new URL(file, project), sha256);
    assert.equal(manifest.program.variant, '8086');

    const boot = json(new URL('brickwright-media.json', import.meta.url)).slots.floppy;
    const floppy = verified(new URL(boot.url, import.meta.url), boot.sha256);
    const board = process.env.BW_BOARD_DIR;
    assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
    const load = name => import(pathToFileURL(resolve(board, name)));
    const {buildBios} = await load('scripts/build-bios.mjs');
    const {I8086Machine, PCXT8086} = await load('src/i8086-machine.js');
    const {InteractiveConsole} = await load('src/interactive-console.js');
    const {injectFile} = await load('src/dos-fat-inject.js');

    const machine = new I8086Machine(PCXT8086);
    assert.equal(machine.variant, manifest.program.variant);
    machine.loadRom(buildBios().bytes);
    machine.chips.fdc1.insert(0, injectFile(floppy, file.toUpperCase(), executable), boot.geometry);
    machine.reset();

    const terminal = new InteractiveConsole(machine, {perKeySteps: 15_000});
    const screen = () => terminal.screen().match(/.{80}/g).map(row => row.trimEnd()).join('\n').trimEnd();
    function waitFor(pattern, context) {
        for (let steps = 0; steps < 20_000_000; steps += 100_000) {
            const output = screen();
            if (pattern.test(output)) return;
            terminal.spin(100_000);
        }
        assert.fail(`${context}:\n${screen()}`);
    }
    function send(line) {
        assert.deepEqual(terminal.type(`${line}\n`), []);
    }

    const dosPrompt = /(?:^|\n)A:\\>$/i;
    waitFor(dosPrompt, 'FreeDOS XT prompt');
    send(file);
    waitFor(banner, 'Forth banner');
    send(': BWSQ DUP * ;');
    waitFor(/BWSQ DUP \* ;\s+ok$/im, 'definition accepted');
    send('7 BWSQ .');
    waitFor(/7 BWSQ \.\s+49\s+ok$/im, 'execute the new word');
    send('BWUNKNOWN');
    waitFor(/BWUNKNOWN[^\n]*\?/i, 'unknown word diagnostic');
    send('8 BWSQ .');
    waitFor(/8 BWSQ \.\s+64\s+ok$/im, 'the previous word still runs after an input error');
    send('BYE');
    waitFor(dosPrompt, 'return to FreeCOM');
    send('echo BW-DOS-READY');
    waitFor(/^BW-DOS-READY\s*$/m, 'FreeCOM accepts another command');
    console.log(`${file} defined and used a word, recovered from an unknown word, and returned to FreeCOM.`);
}
