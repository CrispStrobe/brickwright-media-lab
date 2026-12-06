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

const {archive} = JSON.parse(fromProject('brickwright-media.json'));
verified(fromProject(archive.file), archive.sha256, 'TinyASM archive');
const member = name => execFileSync('unzip', ['-p', fileURLToPath(new URL(archive.file, import.meta.url)),
    `DEVEL/TINYASM/${name}`]);
const assembler = verified(member('TINYASM.EXE'), archive.executableSha256, 'TINYASM.EXE');
const license = member('LICENSE');
const readme = member('README');
assert.ok(license.length && readme.length);
const xt = JSON.parse(fromProject('../dos-guest-media/brickwright-media.json'));
const floppy = xt.slots.floppy;
const pristine = verified(fromProject(`../dos-guest-media/${floppy.url}`), floppy.sha256, 'FreeDOS floppy');

const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const load = file => import(pathToFileURL(resolve(board, file)));
const {buildBios} = await load('scripts/build-bios.mjs');
const {runI8086FloppyBundle} = await load('src/machine-media-i8086.js');
const {injectFile, readFile} = await load('src/dos-fat-inject.js');
const {InteractiveConsole} = await load('src/interactive-console.js');

const source = fromProject('hello.asm').toString('utf8');
const originalMessage = 'Hello from the XT!';
const editedMessage = 'TinyASM rebuilt this COM';
assert.ok(source.includes(originalMessage));
const editedSource = source.replace(originalMessage, editedMessage);
const badSource = source.replace('mov dx, message', 'broken_opcode');
assert.notEqual(badSource, source);
const dos = text => Buffer.from(text.replace(/\r?\n/g, '\r\n'), 'ascii');
// Match the Machines lesson's cleanup on a failed build.
const build = dos([
    '@ECHO OFF',
    'IF EXIST HELLO.COM DEL HELLO.COM',
    'IF EXIST HELLO.LST DEL HELLO.LST',
    'TINYASM -f bin HELLO.ASM -o HELLO.COM -l HELLO.LST',
    'IF NOT ERRORLEVEL 1 GOTO END',
    'IF EXIST HELLO.COM DEL HELLO.COM',
    ':END',
    ''
].join('\n'));
let disk = Uint8Array.from(pristine);
for (const [file, bytes] of [
    ['TINYASM.EXE', assembler], ['LICENSE', license], ['README', readme],
    ['HELLO.ASM', dos(source)], ['EDIT.ASM', dos(editedSource)], ['BAD.ASM', dos(badSource)], ['BUILD.BAT', build]
]) {
    disk = injectFile(disk, file, bytes);
}

const romBytes = buildBios().bytes;
const prompt = /^A:\\>$/i;
function boot(image) {
    const {machine} = runI8086FloppyBundle({
        ...xt, slots: {floppy: floppy.url}, floppy: {geometry: floppy.geometry}
    }, {[floppy.url]: image}, {romBytes});
    const terminal = new InteractiveConsole(machine, {perKeySteps: 15_000});
    const lines = () => terminal.screen().match(/.{80}/g).map(row => row.trim()).filter(Boolean);
    function waitFor(accept, context) {
        for (let tries = 0; tries < 250; tries++) {
            const rows = lines();
            if (accept(rows)) return;
            terminal.spin(100_000);
        }
        assert.fail(`${context}\n${lines().join('\n')}`);
    }
    waitFor(rows => prompt.test(rows.at(-1)), 'cold boot prompt');
    return (command, output) => {
        assert.deepEqual(terminal.type(command + '\n'), [], command);
        waitFor(rows => {
            const start = rows.findLastIndex(row => row.toUpperCase() === 'A:\\>' + command.toUpperCase());
            return start !== -1 && start < rows.length - 1 && prompt.test(rows.at(-1)) &&
                (!output || rows.slice(start + 1, -1).some(output));
        }, command);
    };
}

const shell = boot(disk);
shell('build');
const originalCom = readFile(disk, 'HELLO.COM');
assert.ok(originalCom, 'TinyASM wrote the original COM');
verified(originalCom, '6f05310d43fcc529218e0ba36dca0a8dbd635480a83208e87ca28184f0a84b1c', 'original HELLO.COM');
shell('hello', row => row === originalMessage);
console.log('The original guest build produced the known COM and printed the original message.');

shell('copy /y edit.asm hello.asm');
shell('build');
shell('hello', row => row === editedMessage);
const editedCom = readFile(disk, 'HELLO.COM');
assert.ok(editedCom, 'TinyASM wrote the edited COM');
assert.deepEqual(Buffer.from(editedCom), Buffer.concat([
    Buffer.from('ba0c01b409cd21b8004ccd21', 'hex'), dos(editedMessage + '\n$')
]));
assert.deepEqual(Buffer.from(readFile(disk, 'HELLO.ASM')), dos(editedSource));
assert.ok(Buffer.from(readFile(disk, 'HELLO.LST')).includes(editedMessage), 'the listing contains the edited string');

const saved = disk.slice();
const reopened = boot(saved);
reopened('hello', row => row === editedMessage);
console.log('A fresh boot ran the edited COM from the exported floppy.');

reopened('copy /y bad.asm hello.asm');
reopened('build', row => /Error:/i.test(row));
assert.equal(readFile(saved, 'HELLO.COM'), null, 'a failed build leaves no runnable COM');
assert.deepEqual(readFile(disk, 'HELLO.COM'), editedCom, 'the original saved session retains its successful COM');
console.log('Invalid ASM reached the assembler diagnostic and removed the stale COM from the reopened session.');
