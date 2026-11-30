import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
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
const publisherImage = readPublisherVhd(args[0] || join(here, manifest.slots.publisherVhd));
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

const [kernel, shell, prompt] = manifest.expect;
const chunk = 100_000;

function boot(image, label) {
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
    const rows = () => terminal.screen().match(/.{80}/g).map(row => row.trim()).filter(Boolean);
    for (let steps = chunk; steps <= manifest.bootStepBudget; steps += chunk) {
        terminal.spin(chunk);
        const screen = rows();
        if (screen.some(row => row.includes(kernel)) && screen.some(row => row.includes(shell)) &&
            screen.at(-1) === prompt) {
            const seconds = (performance.now() - bootStarted) / 1000;
            console.log(`${label}: reached PCOMM after ${steps.toLocaleString('en-US')} steps (${seconds.toFixed(2)} s wall time).`);
            return {machine, terminal, rows};
        }
        if (steps % 5_000_000 === 0) {
            console.log(`${label}: still booting after ${steps.toLocaleString('en-US')} steps · ATA LBA ${machine.ata._lba()}`);
        }
    }
    assert.fail(`${label}: PCOMM did not reach its prompt within ${manifest.bootStepBudget} steps (ATA LBA ${machine.ata._lba()})\n${terminal.compact()}`);
}

function command({terminal, rows}, text, expected) {
    assert.deepEqual(terminal.type(text + '\n'), [], text);
    for (let step = 0; step <= 8_000_000; step += chunk) {
        const screen = rows();
        const start = screen.lastIndexOf(prompt + text);
        if (start >= 0 && screen.slice(start + 1).some(expected) && screen.at(-1) === prompt) return;
        if (step < 8_000_000) terminal.spin(chunk);
    }
    assert.fail(`Expected output from ${text}\n${terminal.compact()}`);
}

const fileLine = row => row === 'This is the PDOS/386 full distribution.';
const filename = 'bwprobe.txt';
const directoryName = Buffer.from('BWPROBE TXT');
const inputBytes = Buffer.from(publisherImage.buffer, publisherImage.byteOffset, publisherImage.byteLength);
assert.equal(inputBytes.includes(directoryName), false, 'publisher media already contains the probe name');

function saveGuestDisk(path) {
    const guest = boot(publisherImage, 'Publisher disk');
    command(guest, 'echo pdos386', row => row === 'pdos386');
    command(guest, 'type readme.txt', fileLine);
    command(guest, `copy readme.txt ${filename}`, row => row === prompt);
    command(guest, `type ${filename}`, fileLine);
    writeFileSync(path, guest.machine.ata.mediaBytes(), {flag: 'wx'});
}

const temporary = mkdtempSync(join(tmpdir(), 'pdos386-proof-'));
try {
    const path = join(temporary, 'guest.img');
    saveGuestDisk(path);
    assert.equal(inputBytes.includes(directoryName), false, 'guest changed the source image');
    const saved = readFileSync(path);
    assert.equal(saved.length, publisherImage.length, 'exported HDD length');
    assert.equal(saved.includes(directoryName), true, 'saved HDD lacks the guest-created FAT directory entry');
    const reopened = boot(saved, 'Reopened guest disk');
    command(reopened, `type ${filename}`, fileLine);
    console.log('PDOS/386 reopened its saved HDD on a fresh AT and read back the guest-created file.');
} finally {
    rmSync(temporary, {recursive: true, force: true});
}
