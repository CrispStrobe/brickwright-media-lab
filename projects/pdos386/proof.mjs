import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {manifest, readPublisherVhd} from './media.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const board = resolve(process.env.BW_BOARD_DIR || join(here, '../../../bw-board'));
const load = path => import(pathToFileURL(join(board, path)));
const {ExperimentalI80386ATMachine, [manifest.machineConfig]: base} =
    await load('src/experimental/i80386-at-machine.js');
const {InteractiveConsole} = await load('src/interactive-console.js');

const args = process.argv.slice(2);
assert(args.length <= 1, 'Usage: node proof.mjs [/path/to/pdos.vhd]');
const image = readPublisherVhd(args[0] || join(here, manifest.slots.publisherVhd));
const geometry = manifest.geometry;
const {cylinders, heads, sectors} = geometry;

function verifyRom(file, digest) {
    const bytes = readFileSync(join(board, 'roms/free-at-bios', file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), digest, file);
    return bytes;
}
const bios = verifyRom('BIOS-bochs-legacy',
    '6481181809b58a9f805346a7ecf9bebdaf5b322c32825fb49ee89da51552c4ac');
const vga = verifyRom('vgabios-lgpl.bin',
    '76af53f14955df3edd6365daa64393e91fafe55241c2c00384ff05b740431da1');

// Boot a primary CHS disk as CMOS type 47 on the free-firmware AT.
const cmos = [
    [0x10, 0], [0x12, 0xf0], [0x14, 0], [0x19, 47],
    [0x1b, cylinders & 0xff], [0x1c, cylinders >> 8], [0x1d, heads],
    [0x1e, 0xff], [0x1f, 0xff], [0x20, 0xc8],
    [0x21, cylinders & 0xff], [0x22, cylinders >> 8], [0x23, sectors], [0x3d, 0x02]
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

const machine = new ExperimentalI80386ATMachine(profile, {ataImage: image, ataGeometry: geometry});
machine.loadRom(bios, 0xf0000);
machine.loadRom(bios, 0xff0000);
machine.loadRom(vga, 0xc0000);
const bootStarted = performance.now();
machine.reset();
const terminal = new InteractiveConsole({
    step: () => machine.step(),
    keyIn: scancode => machine.keyIn(scancode),
    mem: {subarray: (start, end) => Uint8Array.from({length: end - start},
        (_, offset) => machine._read386(start + offset))}
}, {perKeySteps: 9000});
const rows = () => terminal.screen().match(/.{80}/g).map(row => row.trim());

const [kernel, shell, prompt] = manifest.expect;
const chunk = 100_000;
let bootSteps = 0;
let lastLba;
while (bootSteps < manifest.bootStepBudget) {
    terminal.spin(chunk);
    bootSteps += chunk;
    const screen = rows();
    if (screen.some(row => row.includes(kernel)) && screen.some(row => row.includes(shell)) &&
        screen.includes(prompt)) break;
    if (bootSteps % 5_000_000 === 0) {
        lastLba = machine.ata._lba();
        console.log(`Still booting after ${bootSteps.toLocaleString('en-US')} steps · ATA LBA ${lastLba}`);
    }
}
assert(rows().includes(prompt),
    `PCOMM did not reach its prompt within ${manifest.bootStepBudget} steps (last ATA LBA ${lastLba})\n${terminal.compact()}`);
assert(rows().some(row => row.includes(kernel)) && rows().some(row => row.includes(shell)), terminal.compact());
const bootSeconds = (performance.now() - bootStarted) / 1000;
console.log(`PDOS/386 reached PCOMM after ${bootSteps.toLocaleString('en-US')} steps (${bootSeconds.toFixed(2)} s wall time).`);

function command(text, expected) {
    assert.deepEqual(terminal.type(text + '\n'), [], text);
    for (let step = 0; step < 8_000_000; step += chunk) {
        const screen = rows().filter(Boolean);
        const start = screen.lastIndexOf(prompt + text);
        if (start >= 0 && screen.slice(start + 1).some(expected) && screen.at(-1) === prompt) return;
        terminal.spin(chunk);
    }
    assert.fail(`Expected output from ${text}\n${terminal.compact()}`);
}
command('echo pdos386', row => row === 'pdos386');
command('type readme.txt', row => row === 'This is the PDOS/386 full distribution.');
command('copy readme.txt bwprobe.txt', row => row === prompt);
command('type bwprobe.txt', row => row === 'This is the PDOS/386 full distribution.');
console.log('PCOMM executed ECHO, read the publisher file, and read back a guest-created copy.');
