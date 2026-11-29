// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to a bw-board checkout.');
const engine = resolve(board, 'src/kim1-machine.js');
if (!existsSync(engine)) {
    console.log('SKIP: this bw-board revision lacks the KIM-1 engine. Use the pin from the KIM CI job.');
    process.exit(2);
}
const {createKim1Machine, controlKim1Machine, stepKim1Machine} = await import(pathToFileURL(engine));
const bytes = readFileSync(new URL('tinybasic.bin', import.meta.url));
const program = ['; KIM-1 expanded RAM'];
for (let offset = 0; offset < bytes.length; offset += 16) {
    const address = (0x0200 + offset).toString(16).padStart(4, '0');
    const line = Array.from(bytes.subarray(offset, offset + 16), value => value.toString(16).padStart(2, '0'));
    program.push(address + ': ' + line.join(' '));
}
const machine = createKim1Machine('; KIM-1 expanded RAM\n0200: EA');
const control = (verb, value) => assert.equal(controlKim1Machine(machine, verb, value), true);
const transcript = () => machine.ttyOutput.replace(/[^\x20-\x7e\r\n\t\b]/g, '');
const wait = predicate => {
    const limit = machine.cpu.cycles + 10_000_000;
    while (!predicate() && machine.running && !machine.error && machine.cpu.cycles < limit) {
        const batch = machine.cpu.cycles + 2000;
        while (machine.running && !machine.error && machine.cpu.cycles < batch) stepKim1Machine(machine);
    }
    assert.equal(machine.error, null);
    assert.ok(predicate(), JSON.stringify(machine.ttyOutput));
};
control('useBrickwrightRom');
control('loadProgram', program.join('\n'));
control('setTty', {enabled: true, baud: 300});
wait(() => /KIM>\s*$/.test(transcript()));
control('sendTty', '0200 G');
wait(() => /Tiny BASIC[\s\S]*\r\n>\s*$/.test(transcript()));
const command = (line, output, prompt = />\s*$/) => {
    const before = transcript().length;
    control('sendTty', line + '\r');
    wait(() => {
        const text = transcript().slice(before);
        return text.includes('\r\n') && prompt.test(text);
    });
    if (output) assert.match(transcript().slice(before), output);
};
command('PRINT 7*6', /\r\n42\r\n/);
command('PRINT -32767/256', /\r\n-127\r\n/);
command('PRINT 32767/1', /\r\n32767\r\n/);
command('PRINT 8/0', /Error 6/);
command('IF -257<-256 THEN PRINT 91', /\r\n91\r\n/);
command('10 LET A=6');
command('20 PRINT "TOTAL";A*7');
command('30 END');
command('LIST', /10 LET A=6[\s\S]*30 END/);
command('RUN', /TOTAL42/);
command('INPUT A', null, /[?]\s*$/);
command('6');
command('PRINT A+1', /\r\n7\r\n/);
console.log('Tiny BASIC booted with the Brickwright monitor. Prompt, arithmetic, error recovery, LIST and RUN passed.');
