import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {geometry, manifest, readPublisherDisk, verify} from './media.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const board = resolve(process.env.BW_BOARD_DIR || join(here, '../../../bw-board'));
const {ExperimentalI80386ATMachine, [manifest.machineConfig]: base} =
    await import(pathToFileURL(join(board, 'src/experimental/i80386-at-machine.js')));
const {InteractiveConsole} = await import(pathToFileURL(join(board, 'src/interactive-console.js')));

const bios = verify(readFileSync(join(board, 'roms/free-at-bios/BIOS-bochs-legacy')),
    '6481181809b58a9f805346a7ecf9bebdaf5b322c32825fb49ee89da51552c4ac', 'Bochs BIOS');
const vga = verify(readFileSync(join(board, 'roms/free-at-bios/vgabios-lgpl.bin')),
    '76af53f14955df3edd6365daa64393e91fafe55241c2c00384ff05b740431da1', 'VGABios');

const writableDisk = readPublisherDisk();

// Type 47 CMOS geometry for the primary disk. Boot from hard disk only.
const cmos = [
    [0x10, 0], [0x12, 0xf0], [0x14, 0], [0x19, 47],
    [0x1b, geometry.cylinders], [0x1c, 0], [0x1d, geometry.heads],
    [0x1e, 0xff], [0x1f, 0xff], [0x20, 0xc8],
    [0x21, geometry.cylinders], [0x22, 0], [0x23, geometry.sectors], [0x3d, 0x02]
];
const profile = {
    ...base,
    functionalInstructionCycles: 6,
    chips: base.chips.map(chip => {
        if (chip.kind !== 'rtc') return chip;
        const values = new Map([...chip.initialCmos, ...cmos]);
        let checksum = 0;
        for (let index = 0x10; index <= 0x2d; index++) checksum += values.get(index) ?? 0;
        values.set(0x2e, checksum >> 8);
        values.set(0x2f, checksum & 0xff);
        return {...chip, initialCmos: [...values]};
    })
};

function boot(media) {
    const machine = new ExperimentalI80386ATMachine(profile, {ataImage: media, ataGeometry: geometry});
    machine.loadRom(bios, 0xf0000);
    machine.loadRom(bios, 0xff0000);
    machine.loadRom(vga, 0xc0000);
    machine.reset();
    const terminal = new InteractiveConsole({
        step: () => machine.step(),
        keyIn: code => machine.keyIn(code),
        // The VGA card owns the text plane on this profile.
        mem: {subarray: (start, end) => Uint8Array.from({length: end - start},
            (_, index) => machine._read386(start + index))}
    }, {perKeySteps: 9000});
    const rows = () => terminal.screen().match(/.{80}/g).map(row => row.trim());
    function waitForRow(predicate, marker, budget = 40_000_000) {
        for (let step = 0; step < budget; step += 100_000) {
            if (rows().some(predicate)) return;
            terminal.spin(100_000);
        }
        assert.fail(`Missing ${marker}\n${rows().filter(Boolean).join('\n')}`);
    }
    waitForRow(row => row.endsWith('login:'), 'login:', 90_000_000);
    terminal.sendLine('root', 0);
    waitForRow(row => row === '#', 'root shell');
    function command(text, expected) {
        assert.deepEqual(terminal.type(text + '\n'), [], text);
        waitForRow(row => row === expected, expected);
    }
    return command;
}

// Each check starts from the publisher disk to keep the builds independent.
const args = process.argv.slice(2);
assert(args.length === 0 || (args.length === 1 && ['--original', '--edited'].includes(args[0])),
    'Usage: node proof.mjs [--original | --edited]');
function compile(multiplier, expected) {
    const command = boot(writableDisk);
    console.log('Minix 2.0.4 reached the root shell on the 386 AT.');
    command(`cd /tmp && echo 'int main() { return 6 * ${multiplier}; }' > demo.c && echo source-ready`, 'source-ready');
    command("cc demo.c -o demo && ./demo; echo result-$?", expected);
    console.log(`Native cc compiled, linked and ran the guest program with ${expected}.`);
}
if (!args.length || args[0] === '--original') compile(7, manifest.expect[0]);
if (!args.length || args[0] === '--edited') compile(8, manifest.expect[1]);
