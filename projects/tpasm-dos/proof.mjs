// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const media = name => new URL(`../dos-guest-media/${name}`, import.meta.url);
const artifacts = JSON.parse(readFileSync(media('artifacts.json')));
const manifest = JSON.parse(readFileSync(media('brickwright-at.json')));
function verified(name) {
    const bytes = readFileSync(media(name));
    assert.deepEqual({bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex')},
        artifacts[name], name);
    return bytes;
}
function member(archive, name) {
    return execFileSync('unzip', ['-p', fileURLToPath(media(archive)), name]);
}

const diskName = manifest.slots.floppy.url;
const boot = verified(diskName);
assert.equal(artifacts[diskName].sha256, manifest.slots.floppy.sha256);
const compiler = 'tpasm-dos.zip';
const coprocessor = 'emu387.zip';
verified(compiler);
verified(coprocessor);

const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const load = name => import(pathToFileURL(resolve(board, name)));
const {createI80386Adapter} = await load('src/i80386-adapter.js');
const {applyMedia} = await load('src/machine-media.js');
const {injectFile, readFile} = await load('src/dos-fat-inject.js');
const {InteractiveConsole} = await load('src/interactive-console.js');
const {createKim1Machine, controlKim1Machine, peekKim1Byte, stepKim1Machine} = await load('src/kim1-machine.js');

const dosText = lines => Buffer.from([...lines, ''].join('\r\n'), 'ascii');
const source = [
    '; Original Brickwright KIM-1 demo with an edited operand.',
    '    processor 6502',
    '    org $0200',
    '    ldx #0',
    '    lda #$2B',
    '    sta $10,x',
    '    brk'
];
const badSource = source.map(line => line.includes('lda') ? '    BROKENOP #$2B' : line);
const assemble = [
    '@ECHO OFF',
    'IF EXIST PROG.HEX DEL PROG.HEX',
    'TPASM -o intel PROG.HEX -l %1.LST %1.ASM',
    'IF NOT ERRORLEVEL 1 GOTO BUILT',
    'IF EXIST PROG.HEX DEL PROG.HEX',
    'ECHO Assembly failed.',
    'GOTO END',
    ':BUILT',
    'IF EXIST PROG.HEX ECHO PROG.HEX ready',
    ':END'
];
let floppy = Uint8Array.from(boot);
for (const [file, bytes] of [
    ['TPASM.EXE', member(compiler, 'tpasm-1.12-dos/tpasm.exe')],
    ['CWSDPMI.EXE', member(compiler, 'tpasm-1.12-dos/CWSDPMI.EXE')],
    ['LICENSE.TXT', member(compiler, 'tpasm-1.12-dos/LICENSE.TXT')],
    ['EMU387.DXE', member(coprocessor, 'bin/emu387.dxe')],
    ['COPYING.DJ', member(coprocessor, 'copying.dj')],
    ['COPYING', member(coprocessor, 'copying')],
    ['GOOD.ASM', dosText(source)],
    ['BAD.ASM', dosText(badSource)],
    ['ASSEMBLE.BAT', dosText(assemble)]
]) floppy = injectFile(floppy, file, bytes);

const adapter = createI80386Adapter({profile: manifest.machineConfig});
const {machine} = adapter;
const bios = readFileSync(resolve(board, 'roms/free-at-bios/BIOS-bochs-legacy'));
const vga = readFileSync(resolve(board, 'roms/free-at-bios/vgabios-lgpl.bin'));
const {applied, errors} = applyMedia({kind: manifest.machine, adapter, machine},
    {bios, floppy, 'vga-rom': vga});
assert.deepEqual(errors, []);
assert.deepEqual(applied.toSorted(), ['bios', 'floppy', 'vga-rom']);
machine.reset();

const terminal = new InteractiveConsole({
    step: () => machine.step(),
    keyIn: code => adapter.keyIn(code),
    mem: {subarray: (start, end) => Uint8Array.from({length: end - start},
        (_, i) => machine._read386(start + i))}
}, {perKeySteps: 15_000});
const screen = () => terminal.screen().match(/.{80}/g).map(row => row.trimEnd()).filter(Boolean).join('\n');
const prompt = /(?:^|\n)A:\\>$/i;
function waitFor(accept, label, maximum) {
    for (let done = 0; done < maximum; done += 500_000) {
        const output = screen();
        if (accept(output)) return output;
        terminal.spin(500_000);
    }
    assert.fail(`${label}:\n${screen()}`);
}
function command(line, expected = /.*/, maximum = 20_000_000) {
    assert.deepEqual(terminal.type(`${line}\n`), []);
    const echo = `A:\\>${line}`.toLowerCase();
    return waitFor(output => {
        const at = output.toLowerCase().lastIndexOf(echo);
        return at !== -1 && prompt.test(output) && expected.test(output.slice(at + echo.length));
    }, line, maximum);
}

waitFor(output => prompt.test(output), 'FreeDOS boot', 40_000_000);
command('cwsdpmi -p -s-');
command('set 387=n');
command('set emu387=a:\\emu387.dxe');
console.log('FreeDOS AT loaded CWSDPMI and configured the software coprocessor.');
command('assemble good', /^PROG\.HEX ready$/m, 240_000_000);

const built = adapter.captureFloppy();
const hex = Buffer.from(readFile(built, 'PROG.HEX')).toString('ascii');
assert.equal(hex, ':07020000A200A92B951000DC\r\n:00000001FF\r\n');
assert.match(Buffer.from(readFile(built, 'GOOD.LST')).toString('ascii'), /00000204\s+95 10/);
console.log('TPASM exported edited Intel HEX and the matching indexed-store listing.');

const kim = createKim1Machine();
assert.equal(controlKim1Machine(kim, 'loadProgram', hex), true);
assert.equal(kim.address, 0x0200);
assert.equal(peekKim1Byte(kim, 0x0010), 0);
assert.equal(controlKim1Machine(kim, 'run'), true);
for (let i = 0; i < 10 && kim.running; i++) stepKim1Machine(kim, {singleStep: false});
assert.equal(kim.error, null);
assert.equal(kim.running, false, 'BRK returned control to the monitor');
assert.equal(kim.executed, 4);
assert.equal(peekKim1Byte(kim, 0x0010), 0x2b);
console.log('KIM-1 ran the exported HEX and stored $2B at $0010.');

command('assemble bad', /^Assembly failed\.$/m, 240_000_000);
const failed = adapter.captureFloppy();
assert.equal(readFile(failed, 'PROG.HEX'), null, 'failed assembly must discard the previous executable');
const listing = Buffer.from(readFile(failed, 'BAD.LST')).toString('ascii');
assert.match(listing, /BROKENOP/);
assert.match(listing, /error/i);
assert.equal(Buffer.from(readFile(built, 'PROG.HEX')).toString('ascii'), hex, 'the earlier export owns its bytes');
console.log('Invalid source kept its diagnostic listing and cleared the previous HEX.');
