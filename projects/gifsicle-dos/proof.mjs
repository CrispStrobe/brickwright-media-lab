// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const media = name => new URL(`../dos-guest-media/${name}`, import.meta.url);
const artifacts = {
    ...JSON.parse(readFileSync(media('artifacts.json'))),
    ...Object.fromEntries(Object.entries(JSON.parse(readFileSync(media('tools/artifacts.json'))))
        .map(([name, artifact]) => [`tools/${name}`, artifact]))
};
const manifest = JSON.parse(readFileSync(media('brickwright-at.json')));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
function verified(name) {
    const bytes = readFileSync(media(name));
    assert.deepEqual({bytes: bytes.length, sha256: sha256(bytes)}, artifacts[name], name);
    return bytes;
}
function member(archive, name) {
    return execFileSync('unzip', ['-p', fileURLToPath(media(archive)), name]);
}

const diskName = manifest.slots.floppy.url;
const boot = verified(diskName);
assert.equal(artifacts[diskName].sha256, manifest.slots.floppy.sha256);
const gifsicle = 'tools/gifsicle-dos.zip';
const extender = 'cwsdpmi.zip';
verified(gifsicle);
verified(extender);

const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const load = name => import(pathToFileURL(resolve(board, name)));
const {createI80386Adapter} = await load('src/i80386-adapter.js');
const {applyMedia} = await load('src/machine-media.js');
const {injectFile, readFile} = await load('src/dos-fat-inject.js');
const {InteractiveConsole} = await load('src/interactive-console.js');

const frames = [
    'R0lGODdhGAAQAIEAABQeK/+qMAAAAAAAACwAAAAAGAAQAEAIMgABCBxIsKDBggESKkx4sKHDhxAjSpxIcOFCigAsKsTIsaPHjhoZUgwZACPJjyhTqgwIADs=',
    'R0lGODdhGAAQAIEAABQeK/+qMAAAAAAAACwAAAAAGAAQAEAIMgABCBxIsKDBgwgFBljIcGHChxAjSpxIkWDDhhUvMqzIsaPHjhodUgwZIGPIjyhTQgwIADs='
];
const batch = Buffer.from([
    '@ECHO OFF',
    'GIFSICLE --delay=%1 ONE.GIF --delay=%2 TWO.GIF --optimize=2 --loopcount=0 --output=%3.GIF',
    'IF ERRORLEVEL 1 GOTO FAILED',
    'IF EXIST %3.GIF ECHO %3.GIF ready',
    'GOTO END',
    ':FAILED',
    'ECHO GIF build failed',
    ':END',
    ''
].join('\r\n'), 'ascii');

let floppy = Uint8Array.from(boot);
for (const [file, bytes] of [
    ['GIFSICLE.EXE', member(gifsicle, 'UTIL/GIFSICLE/gifsicle.exe')],
    ['COPYING', member(gifsicle, 'UTIL/GIFSICLE/COPYING')],
    ['CWSDPMI.EXE', member(extender, 'BIN/CWSDPR0.EXE')],
    ['COPYING.CWS', member(extender, 'DOC/CWSDPMI/COPYING.CWS')],
    ['ONE.GIF', Buffer.from(frames[0], 'base64')],
    ['TWO.GIF', Buffer.from(frames[1], 'base64')],
    ['BUILD.BAT', batch]
]) floppy = injectFile(floppy, file, bytes);

function start(disk) {
    const adapter = createI80386Adapter({profile: manifest.machineConfig});
    const {machine} = adapter;
    const bios = readFileSync(resolve(board, 'roms/free-at-bios/BIOS-bochs-legacy'));
    const vga = readFileSync(resolve(board, 'roms/free-at-bios/vgabios-lgpl.bin'));
    const {applied, errors} = applyMedia({kind: manifest.machine, adapter, machine},
        {bios, floppy: disk, 'vga-rom': vga});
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

    waitFor(output => prompt.test(output), 'FreeDOS boot', 40_000_000);
    return {
        snapshot: () => adapter.captureFloppy(),
        command(line, expected = /.*/, maximum = 20_000_000) {
            assert.deepEqual(terminal.type(`${line}\n`), []);
            const echo = `A:\\>${line}`.toLowerCase();
            return waitFor(output => {
                const at = output.toLowerCase().lastIndexOf(echo);
                return at !== -1 && prompt.test(output) && expected.test(output.slice(at + echo.length));
            }, line, maximum);
        }
    };
}

const guest = start(floppy);
guest.command('cwsdpmi -p -s-');
console.log('FreeDOS AT loaded CWSDPMI.');
guest.command('build 8 24 demo', /^DEMO\.GIF ready$/im, 240_000_000);
const first = Buffer.from(readFile(guest.snapshot(), 'DEMO.GIF'));
assert.equal(sha256(first), '29f6167ade16e505a515196aa9f52484c9dd4a8beed15e0f3d0ad0b134700c12',
    'baseline equals the QEMU output independently decoded in the Media Lab receipt');
console.log('gifsicle produced the reference animation.');

guest.command('build 12 32 edited', /^EDITED\.GIF ready$/im, 240_000_000);
const exported = guest.snapshot();
assert.deepEqual(Buffer.from(readFile(exported, 'DEMO.GIF')), first, 'edited run preserved the first GIF');
const edited = Buffer.from(readFile(exported, 'EDITED.GIF'));
const expected = Buffer.from(first);
// The byte-identical reference fixes both Graphic Control Extensions. Changing
// only their timing leaves the optimized frames, palette and loop block intact.
const control = Buffer.from([0x21, 0xf9, 0x04]);
let offset = -1;
for (const [oldDelay, delay] of [[8, 12], [24, 32]]) {
    offset = expected.indexOf(control, offset + 1);
    assert.ok(offset >= 0);
    assert.equal(expected.readUInt16LE(offset + 4), oldDelay);
    expected.writeUInt16LE(delay, offset + 4);
}
assert.equal(expected.indexOf(control, offset + 1), -1);
assert.deepEqual(edited, expected, 'only the two requested frame delays changed');
assert.equal(readFile(floppy, 'EDITED.GIF'), null, 'the input floppy remains pristine');
const reopened = start(exported);
reopened.command('dir *.gif', /EDITED\s+GIF/i);
console.log('Edited animation changed only the two frame delays; FreeDOS reopened the exported floppy.');
