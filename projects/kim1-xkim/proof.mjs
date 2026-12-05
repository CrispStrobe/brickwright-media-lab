// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const [romFile = new URL('xKIM.bin', import.meta.url), timerFile = new URL('TIMER.HEX', import.meta.url), ...extra] =
    process.argv.slice(2);
assert.equal(extra.length, 0, 'Usage: node projects/kim1-xkim/proof.mjs [xKIM.bin [TIMER.HEX]]');
if (!existsSync(romFile) || !existsSync(timerFile)) {
    if (process.argv.length > 2) throw new Error('The selected xKIM ROM and timer program must both exist.');
    console.log('SKIP: build xKIM.bin and TIMER.HEX with build.sh and build-timer.sh');
    process.exit(2);
}

const rom = readFileSync(romFile);
assert.equal(rom.length, 8192, 'xKIM ROM size');
assert.equal(createHash('sha256').update(rom).digest('hex'),
    'e10ea3d5fc57eb6293a540fa8b7d16ab8297146517b72c2158876279dee917c2', 'xKIM ROM SHA-256');
const timer = readFileSync(timerFile);
const board = resolve(process.env.BW_BOARD_DIR || fileURLToPath(new URL('../../../bw-board', import.meta.url)));
const {createKim1Machine, controlKim1Machine, stepKim1Machine} =
    await import(pathToFileURL(resolve(board, 'src/kim1-machine.js')));

function memoryMap() {
    const map = new Uint8Array(0x20000);
    for (let address = 0; address < 0x10000; address++) {
        const ram = address >= 0x2000 && address < 0xe000;
        const extensionRom = address >= 0xe000 && address < 0xfffa;
        map[address * 2 + 1] = ram ? 2 : extensionRom ? 0 : 1;
        if (extensionRom) map[address * 2] = rom[address - 0xe000];
    }
    return map;
}

const files = [
    {name: 'HELLO.TXT', bytes: Buffer.from('HELLO FROM MEDIA LAB\r\n')},
    {name: 'TIMER.HEX', bytes: timer}
];
function boot(timerLine) {
    const machine = createKim1Machine('; KIM-1 expanded RAM\n0200: EA');
    function control(verb, value) {
        assert.equal(controlKim1Machine(machine, verb, value), true, verb);
    }
    control('useBrickwrightRom');
    control('setMemoryCard', memoryMap());
    control('mountCorshamFiles', files);
    control('setCorshamTimerLine', timerLine);
    control('setTty', {enabled: true, baud: 300});

    const transcript = () => machine.ttyOutput.replace(/[^\x20-\x7e\r\n\t\b]/g, '');
    function waitFor(expected, label, previousLength = 0) {
        const limit = machine.cpu.cycles + 16_000_000;
        while (machine.running && !machine.error && machine.cpu.cycles < limit) {
            const until = Math.min(limit, machine.cpu.cycles + 20_000);
            while (machine.cpu.cycles < until && machine.running && !machine.error) {
                if (stepKim1Machine(machine) <= 0) break;
            }
            const output = transcript().slice(previousLength);
            if (!machine.frontPanel.incoming.length && expected.test(output)) return output;
            if (machine.cpu.cycles < until) break;
        }
        assert.fail(`${timerLine}: ${label} did not complete\n${machine.error || transcript()}`);
    }

    waitFor(/KIM>\s*$/, 'KIM monitor');
    function submit(text, expected) {
        const previousLength = transcript().length;
        control('sendTty', text);
        return waitFor(expected, JSON.stringify(text), previousLength);
    }
    submit('E000 G', /Extended KIM Monitor v1[.]8[\s\S]*>\s*$/);
    return {submit};
}

for (const line of ['none', 'irq', 'nmi']) {
    const {submit} = boot(line);
    if (line === 'none') {
        const before = Math.floor(Date.now() / 1000) * 1000;
        const output = submit('C', /Date: [\s\S]*>\s*$/);
        const clock = output.match(/Date: (\d{2})\/(\d{2})\/(\d{4}), (\d{2}):(\d{2}):(\d{2})/);
        assert.ok(clock, `Unexpected xKIM clock format: ${output}`);
        const [, month, day, year, hour, minute, second] = clock;
        const date = Date.UTC(+year, +month - 1, +day, +hour, +minute, +second);
        assert.ok(date >= before && date <= Date.now(), 'xKIM RTC must report UTC');
        submit('D', /Disk Directory[\s\S]*HELLO[.]TXT[\s\S]*TIMER[.]HEX[\s\S]*>\s*$/);
        submit('T', /Enter filename:\s*$/);
        submit('MISSING.TXT\r', /Failed to open file[\s\S]*>\s*$/);
        submit('T', /Enter filename:\s*$/);
        submit('HELLO.TXT\r', /HELLO FROM MEDIA LAB[\s\S]*>\s*$/);
        console.log('xKIM RTC, directory, file read and missing-file handling passed.');
    }
    submit('L', /load from console:\s*$/);
    submit('TIMER.HEX\r', /Success![\s\S]*>\s*$/);
    submit('J', /J\s*$/);
    const outcome = line === 'none' ? /NO TIMER INTERRUPT[\s\S]*>\s*$/ : /TIMER OK[\s\S]*>\s*$/;
    submit('0200', outcome);
    console.log(`xKIM timer ${line} matched the guest interrupt check.`);
}
