import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, statSync} from 'node:fs';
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
const [installedImage, ...extra] = process.argv.slice(2);
assert(!extra.length, 'Usage: node proof.mjs [INSTALLED-10M.IMG]');
const hddGeometry = {cylinders: 306, heads: 4, sectors: 17};
const hddBytes = hddGeometry.cylinders * hddGeometry.heads * hddGeometry.sectors * 512;

function verify(bytes, sha256, name) {
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, name);
    return bytes;
}

function installerFloppy() {
    const zip = join(here, slots.releaseZip);
    verify(readFileSync(zip), release.sha256, 'publisher archive');
    const floppy = verify(execFileSync('unzip', ['-p', zip, release.floppy], {maxBuffer: 2 * 1024 * 1024}),
        release.floppySha256, 'installer floppy');
    assert.equal(floppy.length, 1474560);
    return floppy;
}

function createAt(hdd) {
    const bios = verify(readFileSync(join(board, 'roms/free-at-bios/BIOS-bochs-legacy')),
        '6481181809b58a9f805346a7ecf9bebdaf5b322c32825fb49ee89da51552c4ac', 'Bochs BIOS');
    const vga = verify(readFileSync(join(board, 'roms/free-at-bios/vgabios-lgpl.bin')),
        '76af53f14955df3edd6365daa64393e91fafe55241c2c00384ff05b740431da1', 'VGABios');
    const chips = atBase.chips.map(chip => {
        if (chip.kind !== 'rtc') return chip;
        const cmos = new Map(chip.initialCmos);
        cmos.set(0x10, hdd ? 0 : 0x40);
        cmos.set(0x3d, hdd ? 0x02 : 0x01);
        let sum = 0;
        for (let index = 0x10; index <= 0x2d; index++) sum += cmos.get(index) ?? 0;
        cmos.set(0x2e, sum >> 8);
        cmos.set(0x2f, sum & 0xff);
        return {...chip, initialCmos: [...cmos]};
    });
    const machine = new ExperimentalI80386ATMachine({...atBase, chips}, {
        ataImage: hdd, ataGeometry: hddGeometry
    });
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

function boot(disk, fromHdd) {
    const {machine, consoleTarget} = createAt(fromHdd ? disk : undefined);
    if (!fromHdd) machine.chips.fdc1.insert(0, disk, geometry);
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
    const prompt = fromHdd ? 'C:\\>' : 'A:\\>';
    if (fromHdd) {
        waitFor(lines => lines.some(row => row.startsWith('Welcome to SvarDOS!')) && lines.at(-1) === prompt,
            'installed SvarDOS prompt', 25_000_000);
    } else {
        waitFor(lines => lines.some(row => row.includes(welcome)) && lines.some(row => row.includes('ESC = Quit to DOS')),
            'language menu', 25_000_000);
        io.tap(0x01); // Escape exits the language menu.
        waitFor(lines => lines.at(-1) === prompt, 'recovery shell prompt', 5_000_000);
    }
    function command(text, expected = row => row === prompt) {
        assert.deepEqual(io.type(text + '\n'), [], text);
        waitFor(lines => {
            const echo = lines.lastIndexOf(prompt + text);
            return echo >= 0 && lines.slice(echo + 1).some(expected) && lines.at(-1) === prompt;
        }, text, 10_000_000);
    }
    return {command, capture: () => fromHdd ? machine.ata.mediaBytes() : disk.slice()};
}

const fromHdd = Boolean(installedImage);
if (fromHdd) {
    const info = statSync(installedImage);
    assert(info.isFile() && info.size === hddBytes, 'expected a type-1 HDD image');
}
const disk = Uint8Array.from(fromHdd ? readFileSync(installedImage) : installerFloppy());
let partitionStart = 0;
if (fromHdd) {
    assert.equal(disk.length, hddBytes, 'type-1 HDD length');
    const mbr = new DataView(disk.buffer);
    assert.equal(mbr.getUint16(510, true), 0xaa55, 'MBR signature');
    assert.equal(disk[446], 0x80, 'active primary partition');
    assert.equal(disk[450], 0x01, 'FAT12 partition');
    partitionStart = mbr.getUint32(454, true) * 512;
    assert(partitionStart > 0 && partitionStart + mbr.getUint32(458, true) * 512 <= disk.length,
        'partition extent');
}
const probeFile = image => readFile(image.subarray(partitionStart), 'BWPROBE.TXT');
assert.equal(probeFile(disk), null, 'pristine probe file');
const {command, capture} = boot(disk, fromHdd);
command('ver', row => row === shell);
if (fromHdd) command('dir c:\\svardos\\pkg.exe', row => /^PKG\s+EXE\s+36,612\s/.test(row));
else command('dir install.com', row => /^INSTALL\s+COM\s+20,265\s/.test(row));
command(`echo ${probe}>BWPROBE.TXT`);
command('type BWPROBE.TXT', row => row === probe);
const saved = capture();
assert.equal(Buffer.from(probeFile(saved)).toString('ascii'), `${probe}\r\n`);
boot(saved, fromHdd).command('type BWPROBE.TXT', row => row === probe);
console.log(fromHdd
    ? '386 AT: installed SvarDOS, package directory and HDD persistence passed.'
    : '386 AT: installer menu, SvarCOM recovery shell and floppy persistence passed.');
