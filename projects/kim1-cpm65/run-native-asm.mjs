// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, statSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {drives} from './profiles.mjs';

const media = name => new URL(name, import.meta.url);
const [archive = fileURLToPath(media('corsham-development.zip')), sourceFile, ...extra] = process.argv.slice(2);
if (extra.length) {
    console.error('Usage: BW_BOARD_DIR=/path/to/bw-board node run-native-asm.mjs [CP/M-65 ZIP [program.asm]]');
    process.exit(2);
}

const source = readFileSync(sourceFile || new URL('./native-demo.asm', import.meta.url), 'utf8');
const lines = source.split(/\r\n|\n|\r/).filter(line => line.trim());
assert.ok(lines.length > 0 && lines.length <= 999, 'Provide 1 to 999 nonempty source lines');
const editorLines = lines.map((line, index) => {
    const input = `${(index + 1) * 10} ${line.replace(/\t/g, ' ')}`;
    assert.match(input, /^[\x20-\x7e]{1,125}$/, `Source line ${index + 1} exceeds BEDIT’s ASCII input limit`);
    return input;
});

const archivePath = resolve(archive);
const size = statSync(archivePath).size;
const candidates = drives.flatMap(drive => {
    const packaged = JSON.parse(readFileSync(media(drive.kind + '-development.json'), 'utf8'));
    return [packaged, drive.original].filter(entry => entry.bytes === size)
        .map(entry => ({drive, sha256: entry.sha256}));
});
assert.ok(candidates.length, 'Expected a pinned CP/M-65 development or upstream archive');
const sha256 = createHash('sha256').update(readFileSync(archivePath)).digest('hex');
const drive = candidates.find(entry => entry.sha256 === sha256)?.drive;
assert.ok(drive, 'CP/M-65 archive checksum mismatch');
const unpack = name => execFileSync('unzip', ['-p', archivePath, name], {maxBuffer: 34 * 1024 * 1024});

const board = process.env.BW_BOARD_DIR || fileURLToPath(new URL('../../../bw-board/', import.meta.url));
const {createKim1Machine, controlKim1Machine, stepKim1Machine} =
    await import(pathToFileURL(resolve(board, 'src/kim1-machine.js')));
const machine = createKim1Machine('; KIM-1 expanded RAM\n0200: EA');
const control = (verb, value) => assert.equal(controlKim1Machine(machine, verb, value), true, verb);

function waitFor(prompt, action, budget) {
    const limit = machine.cpu.cycles + budget;
    while (machine.cpu.cycles < limit && machine.running && !machine.error) {
        for (let count = 0; count < 200; count++) {
            if (stepKim1Machine(machine) <= 0) break;
        }
        const output = machine.ttyOutput;
        if (prompt.test(output)) return output;
    }
    const output = machine.ttyOutput;
    const reason = machine.error || (machine.running ? `exceeded the ${budget} cycle budget` : 'guest stopped');
    throw new Error(`${action} did not reach its prompt (${reason}): ${JSON.stringify(output)}`);
}

function command(line, prompt) {
    control('clearTty');
    control('sendTty', line + '\r');
    return waitFor(prompt, line, 80_000_000);
}

const shell = /A>\s*$/;
const editor = /(?:^|\n)\*?>\s*$/;
control('useBrickwrightRom');
const image = unpack(drive.disk);
control(drive.mount, drive.kind === 'k1013' ? {drive: 0, image} : image);
control('loadProgram', unpack(drive.tape).toString('utf8'));
control('setTty', {enabled: true, baud: 300});
waitFor(/KIM>/, 'KIM-1 monitor', 800_000);
control('sendTty', '0200 G');
waitFor(/CP\/M-65 for the KIM-1[\s\S]*A>\s*$/, 'CP/M-65 boot', 23_000_000);

assert.match(command('BEDIT', editor), /Basic Text Editor/);
for (const line of editorLines) {
    assert.match(command(line, editor), /\r\n\*>\s*$/, `BEDIT did not accept ${line}`);
}
assert.match(command('SAVE BWDEMO.ASM', editor), /Saving BWDEMO\.ASM[\r\n]+>\s*$/);
command('QUIT', shell);

const assembly = command('ASM BWDEMO.ASM BWDEMO.COM', shell);
assert.match(assembly, /Writing binary\.\.\.[\s\S]*Done\./, assembly);
assert.match(command('DIR BWDEMO.COM', shell), /BWDEMO\s+COM/, 'Assembler did not create BWDEMO.COM');

const execution = command('BWDEMO', shell);
const output = execution.replace(/^BWDEMO[\r\n]+/, '').replace(shell, '');
assert.doesNotMatch(output, /(?:^|[\r\n])BWDEMO\?(?:[\r\n]|$)/, 'CP/M-65 did not launch BWDEMO.COM');
process.stdout.write(output + (output.endsWith('\n') ? '' : '\n'));
