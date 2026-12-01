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
const atManifest = JSON.parse(readFileSync(join(project, 'brickwright-at.json'), 'utf8'));
const {url: atFloppyName, ...atFloppy} = atManifest.slots.floppy;
assert.deepEqual({file: atFloppyName, ...atFloppy}, manifest.atFloppy, 'AT import matches the build manifest');
const args = process.argv.slice(2);
const namedAt = args.at(-1) === '--named-at';
const glabios = args.at(-1) === '--glabios';
if (namedAt || glabios) args.pop();
assert(args.length <= 1 && args.every(arg => !arg.startsWith('-')) && (!glabios || !args.length),
    'Usage: node proof.mjs [BUILT-1440.IMG] [--named-at] | --glabios');
const atImage = args[0] || (namedAt ? join(project, atFloppyName) : undefined);
const original = readFileSync(atImage || join(project, manifest.slots.floppy));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const {geometry, sha256} = atImage ? atFloppy : manifest.floppy;
assert.equal(original.length, geometry.cylinders * geometry.heads * geometry.sectors * geometry.bytesPerSector);
assert.equal(digest(original), sha256, 'floppy checksum');
const [banner, prompt] = manifest.expect;

function mountDirect(machine, disk) {
    machine.chips.fdc1.insert(0, disk, geometry);
    return () => disk.slice();
}

function createXt(disk) {
    const machine = new I8086Machine(PCXT8086);
    machine.loadRom(buildBios().bytes);
    return {machine, consoleTarget: machine, capture: mountDirect(machine, disk)};
}

async function prepareGlabios() {
    const glabiosProject = join(project, '../glabios-xt');
    const {slots, release} = JSON.parse(readFileSync(join(glabiosProject, 'brickwright-media.json'), 'utf8'));
    const rom = readFileSync(join(glabiosProject, slots.bios));
    assert.equal(digest(rom), release.sha256, 'GLaBIOS ROM checksum');
    const {PCXT8086_FIRMWARE} = await load('src/i8086-machine.js');
    assert.ok(PCXT8086_FIRMWARE, 'This bw-board checkout does not export PCXT8086_FIRMWARE');
    const {createDebugTarget} = await load('src/debug-target-factory.js');
    return async disk => {
        const {adapter, target} = await createDebugTarget('i8086', {
            config: PCXT8086_FIRMWARE, rom, romAt: 0x100000 - rom.length
        });
        assert.ok(target, 'Missing the functional 8086 debug target');
        const {machine} = adapter;
        return {machine, consoleTarget: {
            step: () => machine.step(),
            keyIn: code => target.keyIn(code),
            mem: machine.mem
        }, capture: mountDirect(machine, disk)};
    };
}

function atConsole(machine) {
    return {
        step: () => machine.step(),
        keyIn: scancode => machine.keyIn(scancode),
        mem: {subarray: (start, end) => Uint8Array.from({length: end - start},
            (_, offset) => machine._read386(start + offset))}
    };
}

async function prepareAt() {
    function firmware(file, sha256) {
        const bytes = readFileSync(join(board, 'roms/free-at-bios', file));
        assert.equal(digest(bytes), sha256, file);
        return bytes;
    }
    const bios = firmware('BIOS-bochs-legacy', '6481181809b58a9f805346a7ecf9bebdaf5b322c32825fb49ee89da51552c4ac');
    const vga = firmware('vgabios-lgpl.bin', '76af53f14955df3edd6365daa64393e91fafe55241c2c00384ff05b740431da1');
    if (namedAt) {
        const {createDebugTarget} = await load('src/debug-target-factory.js');
        const {applyMedia} = await load('src/machine-media.js');
        return async floppy => {
            const {adapter} = await createDebugTarget('i80386', {profile: atManifest.machineConfig});
            const {machine} = adapter;
            const applied = applyMedia({kind: 'i80386', adapter, machine}, {bios, floppy, 'vga-rom': vga});
            assert.deepEqual(applied.errors, []);
            assert.deepEqual(applied.applied.sort(), ['bios', 'floppy', 'vga-rom']);
            return {machine, consoleTarget: atConsole(machine), capture: () => adapter.captureFloppy()};
        };
    }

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
    return disk => {
        const machine = new ExperimentalI80386ATMachine({...base, chips});
        machine.loadRom(bios, 0xf0000);
        machine.loadRom(bios, 0xff0000);
        machine.loadRom(vga, 0xc0000);
        return {machine, consoleTarget: atConsole(machine), capture: mountDirect(machine, disk)};
    };
}

const createMachine = glabios ? await prepareGlabios() : atImage ? await prepareAt() : createXt;
async function boot(disk) {
    const {machine, consoleTarget, capture} = await createMachine(disk);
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
    if (glabios) assert.doesNotMatch(consoleIo.compact(), /POST Error|Press the Any Key/i);
    function command(command, expected = () => true) {
        assert.deepEqual(consoleIo.type(command + '\n'), [], command);
        waitFor(lines => {
            const reply = lines.lastIndexOf(prompt + command);
            return reply >= 0 && lines.slice(reply + 1).some(expected) && lines.at(-1) === prompt;
        }, command);
    }
    return {command, capture};
}

const disk = Uint8Array.from(original);
assert.equal(readFile(disk, 'TEST.TXT'), null, 'pristine floppy');
const {command, capture} = await boot(disk);
command('ver', row => row === banner);
command('dir', row => /^COMMAND\s+COM\s+/.test(row));
command('echo MSDOS40-WORKS>TEST.TXT');
command('type TEST.TXT', row => row === 'MSDOS40-WORKS');
const saved = capture();
assert.equal(Buffer.from(readFile(saved, 'TEST.TXT')).toString('ascii'), 'MSDOS40-WORKS\r\n');
const reopened = await boot(saved);
reopened.command('type TEST.TXT', row => row === 'MSDOS40-WORKS');
const route = glabios ? 'PC/XT with GLaBIOS' : namedAt ? '386 AT named profile' : atImage ? '386 AT' : 'PC/XT';
console.log(`${route}: MS-DOS 4.00 reached A>, executed commands and reopened a guest-written file.`);
