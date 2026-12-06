// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const fromProject = name => readFileSync(new URL(name, import.meta.url));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
function verified(bytes, expected, label) {
    assert.equal(sha256(bytes), expected, `${label} SHA-256`);
    return bytes;
}

const archive = fileURLToPath(new URL('../dos-guest-media/tools/ldebug-dos.zip', import.meta.url));
verified(readFileSync(archive), '936bd2b52c9daf43aa32fb9e32c85a94ac502593faac530fa06c542f97df9d08', 'lDebug archive');
const member = name => execFileSync('unzip', ['-p', archive, name]);
const debuggerCom = verified(member('bin/ldebugu.com'),
    '2550b7e95cc473f9128270fcaca1560dd3f3bc48c5b0626bc836fae694710fb1', 'LDEBUGU.COM');
const license = verified(member('license.txt'),
    'c81134055480d51ee336524d9b00f027091d309b93e184fad52034a126378cfc', 'lDebug license');
const branch = verified(fromProject('branch.com'),
    'b2beef4e2347c07849f1a2a321b7f2acbf797fc292e840cec61ff616bfb5a513', 'BRANCH.COM');

const boot = JSON.parse(fromProject('../dos-guest-media/brickwright-at.json'));
const floppy = boot.slots.floppy;
let disk = Uint8Array.from(verified(fromProject(`../dos-guest-media/${floppy.url}`), floppy.sha256, 'FreeDOS floppy'));

const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const load = file => import(pathToFileURL(resolve(board, 'src', file)));
const {createI80386Adapter} = await load('i80386-adapter.js');
const {applyMedia} = await load('machine-media.js');
const {injectFile} = await load('dos-fat-inject.js');
const {InteractiveConsole} = await load('interactive-console.js');
const {renderI80386VgaFrame} = await load('experimental/i80386-vga-frame.js');

for (const [file, bytes] of [['LDEBUGU.COM', debuggerCom], ['LICENSE.TXT', license], ['BRANCH.COM', branch]]) {
    disk = injectFile(disk, file, bytes);
}
const adapter = createI80386Adapter({profile: boot.machineConfig});
const {machine} = adapter;
const bios = readFileSync(resolve(board, 'roms/free-at-bios/BIOS-bochs-legacy'));
const vga = readFileSync(resolve(board, 'roms/free-at-bios/vgabios-lgpl.bin'));
const {applied, errors} = applyMedia({kind: boot.machine, adapter, machine},
    {bios, floppy: disk, 'vga-rom': vga});
assert.deepEqual(errors, []);
assert.deepEqual(applied.toSorted(), ['bios', 'floppy', 'vga-rom']);
machine.reset();

const terminal = new InteractiveConsole({
    step: () => machine.step(),
    keyIn: key => adapter.keyIn(key),
    mem: {subarray: (start, end) => Uint8Array.from({length: end - start},
        (_, offset) => machine._read386(start + offset))}
}, {perKeySteps: 15_000});
const screen = () => terminal.screen().match(/.{80}/g).map(row => row.trim()).filter(Boolean).join('\n');
function waitFor(expected, label) {
    for (let tries = 0; tries < 250; tries++) {
        const output = screen();
        if (expected.test(output)) return output;
        terminal.spin(100_000);
    }
    assert.fail(`${label}: expected ${expected}\n${screen()}`);
}
function command(line, expected) {
    assert.deepEqual(terminal.type(line + '\n'), [], line);
    return waitFor(expected, line);
}

const dosPrompt = /(?:^|\n)A:\\>$/i;
const debugPrompt = /(?:^|\n)-$/;
waitFor(dosPrompt, 'FreeDOS cold boot');
const frame = renderI80386VgaFrame(machine);
assert.ok(frame?.height > 0, 'VGA has a visible screen');
for (const {ax, result} of [{ax: '2A', result: 'EQUAL'}, {ax: '2B', result: 'DIFFERENT'}]) {
    command('ldebugu branch.com', debugPrompt);
    command('g 103', /AX=002A[^\n]*\n[^\n]*IP=0103[\s\S]*\n-$/i);
    if (ax === '2B') command('r ax 2b', /-r ax 2b\n-$/i);
    command('t', new RegExp(`AX=00${ax}[^\\n]*\\n[^\\n]*IP=0106[\\s\\S]*\\n-$`, 'i'));
    command('g', new RegExp(`(?:^|\\n)PATH: ${result}\\n[\\s\\S]*-$`, 'm'));
    command('q', dosPrompt);
    console.log(`AX=00${ax}, CMP at IP=0103, JNZ at IP=0106, PATH: ${result}, Q returned to FreeDOS.`);
}
