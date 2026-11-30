// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, statSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const packageManifest = JSON.parse(readFileSync(new URL('./corsham-development.json', import.meta.url), 'utf8'));
const [archive = fileURLToPath(new URL(packageManifest.file, import.meta.url)), sourceFile, ...extra] = process.argv.slice(2);
if (extra.length) {
    console.error('Usage: BW_BOARD_DIR=/path/to/bw-board node run-native-asm.mjs [corsham ZIP [program.asm]]');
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
const pinnedArchives = [
    packageManifest,
    {bytes: 514318, sha256: 'cbdba313cc503995d80009b194253cce589cfeed76cc9668a1de2b83a926f0e0'}
];
const size = statSync(archivePath).size;
assert.ok(pinnedArchives.some(entry => entry.bytes === size), 'Expected a pinned Corsham CP/M-65 archive');
const sha256 = createHash('sha256').update(readFileSync(archivePath)).digest('hex');
assert.ok(pinnedArchives.some(entry => entry.bytes === size && entry.sha256 === sha256),
    'Corsham CP/M-65 archive checksum mismatch');
const unpack = name => execFileSync('unzip', ['-p', archivePath, name]);

const board = process.env.BW_BOARD_DIR || fileURLToPath(new URL('../../../bw-board/', import.meta.url));
const {createKim1Machine, controlKim1Machine, stepKim1Machine} =
    await import(pathToFileURL(resolve(board, 'src/kim1-machine.js')));
const machine = createKim1Machine('; KIM-1 expanded RAM\n0200: EA');
const control = (verb, value) => assert.equal(controlKim1Machine(machine, verb, value), true, verb);

function waitFor(prompt, action, budget = 20_000_000) {
    const limit = machine.cpu.cycles + budget;
    while (machine.cpu.cycles < limit && machine.running && !machine.error) {
        for (let count = 0; count < 200; count++) {
            if (stepKim1Machine(machine) <= 0) break;
        }
        const output = machine.ttyOutput;
        if (prompt.test(output)) return output;
    }
    const output = machine.ttyOutput;
    throw new Error(`${action} did not reach its prompt: ${machine.error || JSON.stringify(output)}`);
}

function command(line, prompt) {
    control('clearTty');
    control('sendTty', line + '\r');
    return waitFor(prompt, line);
}

const shell = /A>\s*$/;
const editor = /(?:^|\n)\*?>\s*$/;
control('useBrickwrightRom');
control('mountCorshamDisk', unpack('CPM-BOOT.DSK'));
control('loadProgram', unpack('bootsdshield.pap').toString('utf8'));
control('setTty', {enabled: true, baud: 300});
waitFor(/KIM>/, 'KIM-1 monitor');
control('sendTty', '0200 G');
waitFor(/CP\/M-65 for the KIM-1[\s\S]*A>\s*$/, 'CP/M-65 boot');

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
