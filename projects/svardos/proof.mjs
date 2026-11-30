import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const board = resolve(process.env.BW_BOARD_DIR || join(here, '../../../bw-board'));
const load = path => import(pathToFileURL(join(board, path)));
const {InteractiveConsole} = await load('src/interactive-console.js');
const {readFile} = await load('src/dos-fat-inject.js');
const {ExperimentalI80386ATMachine, PCAT80386_EXPERIMENTAL_4M_HDD_FREEDOS_VGA: atBase} =
    await load('src/experimental/i80386-at-machine.js');

const manifest = JSON.parse(readFileSync(join(here, 'brickwright-media.json'), 'utf8'));
const {release, slots, floppyGeometry: geometry} = manifest;
const [welcome, shell, probe] = manifest.expect;

function verify(bytes, sha256, name) {
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, name);
    return bytes;
}

const zip = join(here, slots.releaseZip);
verify(readFileSync(zip), release.sha256, 'publisher archive');
const original = verify(execFileSync('unzip', ['-p', zip, release.floppy], {maxBuffer: 2 * 1024 * 1024}),
    release.floppySha256, 'installer floppy');
assert.equal(original.length, 1474560);

function createAt() {
    const bios = verify(readFileSync(join(board, 'roms/free-at-bios/BIOS-bochs-legacy')),
        '6481181809b58a9f805346a7ecf9bebdaf5b322c32825fb49ee89da51552c4ac', 'Bochs BIOS');
    const vga = verify(readFileSync(join(board, 'roms/free-at-bios/vgabios-lgpl.bin')),
        '76af53f14955df3edd6365daa64393e91fafe55241c2c00384ff05b740431da1', 'VGABios');
    const chips = atBase.chips.map(chip => {
        if (chip.kind !== 'rtc') return chip;
        const cmos = new Map(chip.initialCmos);
        cmos.set(0x10, 0x40);
        cmos.set(0x3d, 0x01);
        let sum = 0;
        for (let index = 0x10; index <= 0x2d; index++) sum += cmos.get(index) ?? 0;
        cmos.set(0x2e, sum >> 8);
        cmos.set(0x2f, sum & 0xff);
        return {...chip, initialCmos: [...cmos]};
    });
    const machine = new ExperimentalI80386ATMachine({...atBase, chips});
    machine.loadRom(bios, 0xf0000);
    machine.loadRom(bios, 0xff0000);
    machine.loadRom(vga, 0xc0000);
    return {machine, consoleTarget: {
        step: () => machine.step(),
        keyIn: scancode => machine.keyIn(scancode),
        mem: {subarray: (start, end) => Uint8Array.from({length: end - start},
            (_, offset) => machine._read386(start + offset))}
    }};
}

function recoveryShell(disk) {
    const {machine, consoleTarget} = createAt();
    machine.chips.fdc1.insert(0, disk, geometry);
    machine.reset();
    const io = new InteractiveConsole(consoleTarget, {perKeySteps: 15000});
    const rows = () => io.screen().match(/.{80}/g).map(row => row.trim()).filter(Boolean);
    function waitFor(predicate, label, limit) {
        for (let steps = 0; steps <= limit; steps += 100_000) {
            if (predicate(rows())) return;
            if (steps < limit) io.spin(100_000);
        }
        assert.fail(`Missing ${label}\n${rows().join('\n')}`);
    }
    waitFor(lines => lines.some(row => row.includes(welcome)) && lines.some(row => row.includes('ESC = Quit to DOS')),
        'language menu', 25_000_000);
    io.tap(0x01); // Escape exits the language menu.
    const prompt = 'A:\\>';
    waitFor(lines => lines.at(-1) === prompt, 'recovery shell prompt', 5_000_000);
    return (text, expected) => {
        assert.deepEqual(io.type(text + '\n'), [], text);
        waitFor(lines => {
            const echo = lines.lastIndexOf(prompt + text);
            return echo >= 0 && lines.slice(echo + 1).some(expected) && lines.at(-1) === prompt;
        }, text, 10_000_000);
    };
}

const disk = Uint8Array.from(original);
assert.equal(readFile(disk, 'TEST.TXT'), null);
const command = recoveryShell(disk);
command('ver', row => row === shell);
command('dir install.com', row => /^INSTALL\s+COM\s+20,265\s/.test(row));
command(`echo ${probe}>TEST.TXT`, row => row === 'A:\\>');
command('type TEST.TXT', row => row === probe);
assert.equal(Buffer.from(readFile(disk, 'TEST.TXT')).toString('ascii'), `${probe}\r\n`);
recoveryShell(disk.slice())('type TEST.TXT', row => row === probe);
console.log('386 AT: installer menu, SvarCOM recovery shell and floppy persistence passed.');
