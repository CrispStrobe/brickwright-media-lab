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
const [atImage, ...extra] = process.argv.slice(2);
assert(!extra.length, 'Usage: node proof.mjs [BUILT-1440.IMG]');
const original = readFileSync(atImage || join(project, manifest.slots.floppy));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const {geometry, sha256} = atImage ? manifest.atFloppy : manifest.floppy;
assert.equal(original.length, geometry.cylinders * geometry.heads * geometry.sectors * geometry.bytesPerSector);
assert.equal(digest(original), sha256, 'floppy checksum');
const [banner, prompt] = manifest.expect;

function createXt() {
    const machine = new I8086Machine(PCXT8086);
    machine.loadRom(buildBios().bytes);
    return {machine, consoleTarget: machine};
}

async function prepareAt() {
    const {ExperimentalI80386ATMachine, PCAT80386_EXPERIMENTAL_4M_HDD_FREEDOS_VGA: base} =
        await load('src/experimental/i80386-at-machine.js');
    const chips = base.chips.map(chip => {
        if (chip.kind !== 'rtc') return chip;
        const cmos = new Map(chip.initialCmos);
        cmos.set(0x10, 0x40); // 1.44 MB drive A.
        cmos.set(0x3d, 0x01); // Boot drive A.
        let sum = 0;
        for (let index = 0x10; index <= 0x2d; index++) sum += cmos.get(index) ?? 0;
        cmos.set(0x2e, sum >> 8);
        cmos.set(0x2f, sum & 0xff);
        return {...chip, initialCmos: [...cmos]};
    });
    function firmware(file, sha256) {
        const bytes = readFileSync(join(board, 'roms/free-at-bios', file));
        assert.equal(digest(bytes), sha256, file);
        return bytes;
    }
    const bios = firmware('BIOS-bochs-legacy', '6481181809b58a9f805346a7ecf9bebdaf5b322c32825fb49ee89da51552c4ac');
    const vga = firmware('vgabios-lgpl.bin', '76af53f14955df3edd6365daa64393e91fafe55241c2c00384ff05b740431da1');
    return () => {
        const machine = new ExperimentalI80386ATMachine({...base, chips});
        machine.loadRom(bios, 0xf0000);
        machine.loadRom(bios, 0xff0000);
        machine.loadRom(vga, 0xc0000);
        return {machine, consoleTarget: {
            step: () => machine.step(),
            keyIn: scancode => machine.keyIn(scancode),
            mem: {subarray: (start, end) => Uint8Array.from({length: end - start},
                (_, offset) => machine._read386(start + offset))}
        }};
    };
}

const createMachine = atImage ? await prepareAt() : createXt;
function boot(disk) {
    const {machine, consoleTarget} = createMachine();
    machine.chips.fdc1.insert(0, disk, geometry);
    machine.reset();
    const consoleIo = new InteractiveConsole(consoleTarget, {perKeySteps: 15000});
    const rows = () => consoleIo.screen().match(/.{80}/g).map(row => row.trim()).filter(Boolean);
    function waitFor(predicate, label) {
        const limit = atImage ? 25_000_000 : 12_000_000;
        for (let steps = 0; steps <= limit; steps += 100_000) {
            if (predicate(rows())) return;
            if (steps < limit) consoleIo.spin(100_000);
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
console.log(`${atImage ? '386 AT' : 'PC/XT'}: MS-DOS 4.00 reached A>, executed commands and reopened a guest-written file.`);
