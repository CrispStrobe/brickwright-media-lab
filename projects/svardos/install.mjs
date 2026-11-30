import assert from 'node:assert/strict';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {installerFloppy, verify} from './media.mjs';

const [output, ...extra] = process.argv.slice(2);
assert(output && !extra.length, 'Usage: node install.mjs OUTPUT.IMG');
assert(!existsSync(output), 'the output disk already exists');
const board = resolve(process.env.BW_BOARD_DIR || fileURLToPath(new URL('../../../bw-board', import.meta.url)));
const load = path => import(pathToFileURL(join(board, 'src', path)));
const {createDebugTarget} = await load('debug-target-factory.js');
const {applyMedia} = await load('machine-media.js');
const {InteractiveConsole} = await load('interactive-console.js');
const bios = verify(readFileSync(join(board, 'roms/free-at-bios/BIOS-bochs-legacy')),
    '6481181809b58a9f805346a7ecf9bebdaf5b322c32825fb49ee89da51552c4ac', 'Bochs BIOS');
const vga = verify(readFileSync(join(board, 'roms/free-at-bios/vgabios-lgpl.bin')),
    '76af53f14955df3edd6365daa64393e91fafe55241c2c00384ff05b740431da1', 'VGABios');
const floppy = installerFloppy();

async function boot(hdd, installer = false) {
    const {adapter} = await createDebugTarget('i80386', {profile: 'freedos-vga'});
    const {machine} = adapter;
    const entries = {bios, 'vga-rom': vga, hdd, ...(installer ? {floppy} : {})};
    assert.deepEqual(applyMedia({kind: 'i80386', adapter, machine}, entries).errors, []);
    machine.reset();
    const io = new InteractiveConsole({
        step: () => machine.step(),
        keyIn: code => machine.keyIn(code),
        mem: {subarray: (start, end) => Uint8Array.from({length: end - start},
            (_, offset) => machine._read386(start + offset))}
    }, {perKeySteps: 15000});
    function waitFor(marker, budget = 30_000_000) {
        for (let steps = 0; steps <= budget; steps += 100_000) {
            const rows = io.screen().match(/.{80}/g).map(line => line.trim()).filter(Boolean);
            const failure = rows.find(row => row.includes('WRITE FAILURE') || row.includes('(A)bort, (R)etry'));
            if (failure) assert.fail(rows.join('\n'));
            if (rows.some(row => row.includes(marker))) {
                console.log(marker);
                return;
            }
            if (steps && steps % 50_000_000 === 0) console.log(`${steps.toLocaleString('en-US')} steps · ${rows.at(-1)}`);
            if (steps < budget) io.spin(100_000);
        }
        assert.fail(`Missing ${marker}\n${io.compact()}`);
    }
    return {
        waitFor,
        accept(marker) { waitFor(marker); io.tap(0x1c); },
        save: () => machine.ata.mediaBytes()
    };
}

function selectEnglish(guest) {
    guest.accept('Select your preferred language');
    guest.accept('Choose your keyboard layout');
    guest.accept('You are about to install SvarDOS');
}

const blank = await boot(new Uint8Array(306 * 4 * 17 * 512), true);
selectEnglish(blank);
blank.accept('Create a partition automatically');
blank.waitFor('Your computer will reboot now.');

const partitioned = await boot(blank.save(), true);
selectEnglish(partitioned);
partitioned.accept('C: [10 MiB, hda0]');
partitioned.accept('Format drive C:');
partitioned.accept('installation of SvarDOS to C:');
partitioned.waitFor('Please remove the installation disk');

const staged = await boot(partitioned.save());
staged.waitFor('SvarDOS has been installed', 900_000_000);
const disk = staged.save();
const installed = await boot(disk);
installed.waitFor('Welcome to SvarDOS!');
installed.waitFor('C:\\>');
writeFileSync(output, disk, {flag: 'wx'});
console.log(`Installed SvarDOS HDD saved to ${output}`);
