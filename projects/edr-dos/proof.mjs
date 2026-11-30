import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {manifest, readPublisherFloppy, verify} from './media.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const board = resolve(process.env.BW_BOARD_DIR || join(here, '../../../bw-board'));
const load = path => import(pathToFileURL(join(board, path)));
const {InteractiveConsole} = await load('src/interactive-console.js');
const {I8086Machine, PCXT8086} = await load('src/i8086-machine.js');
const {buildBios} = await load('scripts/build-bios.mjs');
const {readFile} = await load('src/dos-fat-inject.js');
const {ExperimentalI80386ATMachine, PCAT80386_EXPERIMENTAL_4M_HDD_FREEDOS_VGA: atBase} =
    await load('src/experimental/i80386-at-machine.js');

const args = process.argv.slice(2);
assert(!args.length || (args.length === 1 && args[0] === '--named-at'), 'Usage: node proof.mjs [--named-at]');
const namedAt = args[0] === '--named-at';
const original = readPublisherFloppy();
const {geometry} = manifest.floppy;

function createXt(disk) {
    const machine = new I8086Machine(PCXT8086);
    machine.loadRom(buildBios().bytes);
    return mountDirect(machine, disk, machine);
}

function mountDirect(machine, disk, consoleTarget) {
    machine.chips.fdc1.insert(0, disk, geometry);
    return {machine, consoleTarget, capture: () => disk.slice()};
}

function atConsole(machine) {
    return {
        step: () => machine.step(),
        keyIn: code => machine.keyIn(code),
        mem: {subarray: (start, end) => Uint8Array.from({length: end - start},
            (_, offset) => machine._read386(start + offset))}
    };
}

async function prepareAt() {
    const bios = verify(readFileSync(join(board, 'roms/free-at-bios/BIOS-bochs-legacy')),
        '6481181809b58a9f805346a7ecf9bebdaf5b322c32825fb49ee89da51552c4ac', 'Bochs BIOS');
    const vga = verify(readFileSync(join(board, 'roms/free-at-bios/vgabios-lgpl.bin')),
        '76af53f14955df3edd6365daa64393e91fafe55241c2c00384ff05b740431da1', 'VGABios');
    if (namedAt) {
        const {createDebugTarget} = await load('src/debug-target-factory.js');
        const {applyMedia} = await load('src/machine-media.js');
        return async floppy => {
            const {adapter, target} = await createDebugTarget('i80386', {profile: 'freedos-vga'});
            const {machine} = adapter;
            const applied = applyMedia({kind: 'i80386', adapter, machine}, {bios, floppy, 'vga-rom': vga});
            assert.deepEqual(applied.errors, []);
            assert.deepEqual(applied.applied.sort(), ['bios', 'floppy', 'vga-rom']);
            return {machine, consoleTarget: atConsole(machine), capture: () => adapter.captureFloppy(),
                dispose: () => target.destroy?.()};
        };
    }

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
    return disk => {
        const machine = new ExperimentalI80386ATMachine({...atBase, chips});
        machine.loadRom(bios, 0xf0000);
        machine.loadRom(bios, 0xff0000);
        machine.loadRom(vga, 0xc0000);
        return mountDirect(machine, disk, atConsole(machine));
    };
}

const [banner, prompt, savedLine] = manifest.expect;
async function boot(createMachine, disk) {
    const {machine, consoleTarget, capture, dispose} = await createMachine(disk);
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
    const command = (line, expected = () => true) => {
        assert.deepEqual(io.type(line + '\n'), [], line);
        waitFor(rows => {
            const start = rows.lastIndexOf(prompt + line);
            return start >= 0 && rows.slice(start + 1).some(expected) &&
                rows.filter(Boolean).at(-1) === prompt;
        }, line);
    };
    return {command, capture, dispose};
}

const at = [namedAt ? '386 AT named profile' : '386 AT', await prepareAt()];
for (const [name, createMachine] of [['PC/XT', createXt], at]) {
    const disk = Uint8Array.from(original);
    assert.equal(readFile(disk, 'TEST.TXT'), null, 'pristine floppy must lack the test file');
    const {command, capture, dispose} = await boot(createMachine, disk);
    let saved;
    try {
        command('ver', row => row === 'Enhanced DR-DOS based on Caldera OpenDOS 7.01');
        command('dir', row => /^COMMAND\s+COM\s+/.test(row));
        command(`echo ${savedLine}>TEST.TXT`);
        command('type TEST.TXT', row => row === savedLine);
        saved = capture();
        assert.equal(Buffer.from(readFile(saved, 'TEST.TXT')).toString('ascii'), `${savedLine}\r\n`);
    } finally {
        dispose?.();
    }

    const reopened = await boot(createMachine, saved);
    try {
        reopened.command('type TEST.TXT', row => row === savedLine);
    } finally {
        reopened.dispose?.();
    }
    console.log(`${name}: EDR-DOS boot, VER, DIR, write and fresh-boot readback passed.`);
}
