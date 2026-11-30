import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(readFileSync(join(here, 'brickwright-media.json'), 'utf8'));
const board = resolve(process.env.BW_BOARD_DIR || join(here, '../../../bw-board'));
const load = path => import(pathToFileURL(join(board, path)));
const {InteractiveConsole} = await load('src/interactive-console.js');
const {I8086Machine, PCXT8086} = await load('src/i8086-machine.js');
const {buildBios} = await load('scripts/build-bios.mjs');
const {readFile} = await load('src/dos-fat-inject.js');
const {ExperimentalI80386ATMachine, PCAT80386_EXPERIMENTAL_4M_HDD_FREEDOS_VGA: atBase} =
    await load('src/experimental/i80386-at-machine.js');

function verify(bytes, sha256, name) {
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, name);
    return bytes;
}

const zip = join(here, manifest.slots.releaseZip);
verify(readFileSync(zip), '9476b59dc44c2418257f085211eb2b714b9dd74dc100dad6473952dd69d338fd', 'release ZIP');
const original = verify(execFileSync('unzip', ['-p', zip, 'edrdos.img'], {maxBuffer: 2 * 1024 * 1024}),
    '24112f637f9a588795d194e2c3b9aa66116781e6a9601d9ff2c0dc7a715631ce', 'release floppy');
const geometry = {cylinders: 80, heads: 2, sectors: 18, bytesPerSector: 512};

function createXt() {
    const machine = new I8086Machine(PCXT8086);
    machine.loadRom(buildBios().bytes);
    return {machine, consoleTarget: machine};
}

function createAt() {
    const chips = atBase.chips.map(chip => {
        if (chip.kind !== 'rtc') return chip;
        const values = new Map(chip.initialCmos);
        values.set(0x10, 0x40);
        values.set(0x3d, 0x01);
        let checksum = 0;
        for (let index = 0x10; index <= 0x2d; index++) checksum += values.get(index) ?? 0;
        values.set(0x2e, checksum >> 8);
        values.set(0x2f, checksum & 0xff);
        return {...chip, initialCmos: [...values]};
    });
    const machine = new ExperimentalI80386ATMachine({...atBase, chips});
    const bios = verify(readFileSync(join(board, 'roms/free-at-bios/BIOS-bochs-legacy')),
        '6481181809b58a9f805346a7ecf9bebdaf5b322c32825fb49ee89da51552c4ac', 'Bochs BIOS');
    const vga = verify(readFileSync(join(board, 'roms/free-at-bios/vgabios-lgpl.bin')),
        '76af53f14955df3edd6365daa64393e91fafe55241c2c00384ff05b740431da1', 'VGABios');
    machine.loadRom(bios, 0xf0000);
    machine.loadRom(bios, 0xff0000);
    machine.loadRom(vga, 0xc0000);
    const consoleTarget = {
        step: () => machine.step(),
        keyIn: code => machine.keyIn(code),
        mem: {subarray: (start, end) => Uint8Array.from({length: end - start},
            (_, offset) => machine._read386(start + offset))}
    };
    return {machine, consoleTarget};
}

const [banner, prompt, savedLine] = manifest.expect;
function boot(createMachine, disk) {
    const {machine, consoleTarget} = createMachine();
    machine.chips.fdc1.insert(0, disk, geometry);
    machine.reset();
    const io = new InteractiveConsole(consoleTarget, {perKeySteps: 15000});
    const rows = () => io.screen().match(/.{80}/g).map(row => row.trim());
    function waitFor(predicate, label, limit = 15_000_000) {
        for (let steps = 0; steps <= limit; steps += 100_000) {
            if (predicate(rows())) return;
            io.spin(100_000);
        }
        assert.fail(`Missing ${label}\n${rows().filter(Boolean).join('\n')}`);
    }
    waitFor(rows => rows.includes(prompt) && rows.some(line => line.includes(banner)), 'kernel and prompt', 25_000_000);
    return (command, expected = () => true) => {
        assert.deepEqual(io.type(command + '\n'), [], command);
        waitFor(rows => {
            const start = rows.lastIndexOf(prompt + command);
            return start >= 0 && rows.slice(start + 1).some(expected) &&
                rows.filter(Boolean).at(-1) === prompt;
        }, command);
    };
}

for (const [name, createMachine] of [['PC/XT', createXt], ['386 AT', createAt]]) {
    const disk = Uint8Array.from(original);
    assert.equal(readFile(disk, 'TEST.TXT'), null, 'pristine floppy must lack the test file');
    const command = boot(createMachine, disk);
    command('ver', row => row === 'Enhanced DR-DOS based on Caldera OpenDOS 7.01');
    command('dir', row => /^COMMAND\s+COM\s+/.test(row));
    command(`echo ${savedLine}>TEST.TXT`);
    command('type TEST.TXT', row => row === savedLine);
    assert.equal(Buffer.from(readFile(disk, 'TEST.TXT')).toString('ascii'), `${savedLine}\r\n`);

    const reopened = boot(createMachine, disk.slice());
    reopened('type TEST.TXT', row => row === savedLine);
    console.log(`${name}: EDR-DOS boot, VER, DIR, write and fresh-boot readback passed.`);
}
