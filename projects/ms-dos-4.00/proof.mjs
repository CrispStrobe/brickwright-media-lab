import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const project = fileURLToPath(new URL('.', import.meta.url));
const board = resolve(process.env.BW_BOARD_DIR || join(project, '../../../bw-board'));
const load = path => import(pathToFileURL(join(board, path)));
const {I8086Machine, PCXT8086} = await load('src/i8086-machine.js');
const {InteractiveConsole} = await load('src/interactive-console.js');
const {readFile} = await load('src/dos-fat-inject.js');
const {buildBios} = await load('scripts/build-bios.mjs');

const manifest = JSON.parse(readFileSync(join(project, 'brickwright-media.json'), 'utf8'));
const original = readFileSync(join(project, manifest.slots.floppy));
assert.equal(createHash('sha256').update(original).digest('hex'), manifest.floppy.sha256);
const [banner, prompt] = manifest.expect;
const bios = buildBios().bytes;

function boot(disk) {
    const machine = new I8086Machine(PCXT8086);
    machine.loadRom(bios);
    machine.chips.fdc1.insert(0, disk, manifest.floppy.geometry);
    machine.reset();
    const consoleIo = new InteractiveConsole(machine, {perKeySteps: 12000});
    const rows = () => consoleIo.screen().match(/.{80}/g).map(row => row.trim()).filter(Boolean);
    function waitFor(predicate, label) {
        for (let steps = 0; steps < 12_000_000; steps += 100_000) {
            if (predicate(rows())) return;
            consoleIo.spin(100_000);
        }
        assert.fail(`Missing ${label}\n${rows().join('\n')}`);
    }
    waitFor(lines => lines.includes(banner) && lines.at(-1) === prompt, 'MS-DOS 4.00 and A> prompt');
    return (command, expected = () => true) => {
        assert.deepEqual(consoleIo.type(command + '\n'), [], command);
        waitFor(lines => {
            const reply = lines.lastIndexOf(prompt + command);
            return reply >= 0 && lines.slice(reply + 1).some(expected) && lines.at(-1) === prompt;
        }, command);
    };
}

const disk = Uint8Array.from(original);
assert.equal(readFile(disk, 'TEST.TXT'), null, 'pristine floppy');
const command = boot(disk);
command('ver', row => row === banner);
command('dir', row => /^COMMAND\s+COM\s+/.test(row));
command('echo MSDOS40-WORKS>TEST.TXT');
command('type TEST.TXT', row => row === 'MSDOS40-WORKS');
assert.equal(Buffer.from(readFile(disk, 'TEST.TXT')).toString('ascii'), 'MSDOS40-WORKS\r\n');
const reopened = boot(disk.slice());
reopened('type TEST.TXT', row => row === 'MSDOS40-WORKS');
console.log('Mainstream MS-DOS 4.00 reached A>, executed commands and reopened a guest-written file.');
