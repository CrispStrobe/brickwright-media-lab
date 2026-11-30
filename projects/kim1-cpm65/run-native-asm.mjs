// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {closeSync, openSync, readFileSync, statSync, unlinkSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {drives, rawDisk} from './profiles.mjs';
import {stageSourceDisk} from './stage-source.mjs';

const media = name => new URL(name, import.meta.url);
const {positionals, values} = parseArgs({
    allowPositionals: true,
    options: {
        'save-image': {type: 'string'}, 'reopen-image': {type: 'string'},
        'stage-source': {type: 'boolean'}
    }
});
const [archive = fileURLToPath(media('corsham-development.zip')), sourceFile, ...extra] = positionals;
const {'save-image': saveImage, 'reopen-image': reopenImage, 'stage-source': stageSource} = values;
if (extra.length || saveImage === '' || reopenImage === '' || (reopenImage && (sourceFile || saveImage || stageSource))) {
    console.error('Usage: node run-native-asm.mjs [--stage-source] [--save-image output.img] [CP/M-65 ZIP [program.asm]]');
    console.error('       node run-native-asm.mjs --reopen-image saved.img [CP/M-65 ZIP]');
    process.exit(2);
}

function prepareEditorLines(source) {
    const lines = source.split(/\r\n|\n|\r/).filter(line => line.trim());
    assert.ok(lines.length > 0 && lines.length <= 999, 'Provide 1 to 999 nonempty source lines');
    return lines.map((line, index) => {
        const input = `${(index + 1) * 10} ${line.replace(/\t/g, ' ')}`;
        assert.match(input, /^[\x20-\x7e]{1,125}$/, `Source line ${index + 1} exceeds BEDIT’s ASCII input limit`);
        return input;
    });
}
function writeNewImage(file, bytes) {
    const fd = openSync(file, 'wx');
    try {
        try {
            writeFileSync(fd, bytes);
        } finally {
            closeSync(fd);
        }
    } catch (error) {
        unlinkSync(file);
        throw error;
    }
}

const source = reopenImage ? null : readFileSync(sourceFile || media('native-demo.asm'), 'utf8');
const editorLines = !reopenImage && !stageSource ? prepareEditorLines(source) : null;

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
const mount = image => control(drive.mount, drive.kind === 'k1013' ? {drive: 0, image} : image);
control('useBrickwrightRom');
mount(unpack(drive.disk));
if (reopenImage) {
    const original = rawDisk(machine, drive.kind);
    assert.equal(statSync(reopenImage).size, original.length, 'Saved CP/M-65 disk size does not match the drive');
    const saved = readFileSync(reopenImage);
    assert.ok(saved.subarray(0, drive.bootBytes).equals(Buffer.from(original.subarray(0, drive.bootBytes))),
        'Saved CP/M-65 boot track does not match the drive');
    mount(saved);
} else if (stageSource) {
    mount(stageSourceDisk(rawDisk(machine, drive.kind), drive.kind, source));
}
control('loadProgram', unpack(drive.tape).toString('utf8'));
control('setTty', {enabled: true, baud: 300});
waitFor(/KIM>/, 'KIM-1 monitor', 800_000);
control('sendTty', '0200 G');
waitFor(/CP\/M-65 for the KIM-1[\s\S]*A>\s*$/, 'CP/M-65 boot', 23_000_000);

if (editorLines) {
    assert.match(command('BEDIT', editor), /Basic Text Editor/);
    for (const line of editorLines) {
        assert.match(command(line, editor), /\r\n\*>\s*$/, `BEDIT did not accept ${line}`);
    }
    assert.match(command('SAVE BWDEMO.ASM', editor), /Saving BWDEMO\.ASM[\r\n]+>\s*$/);
    command('QUIT', shell);
}

if (!reopenImage) {
    const assembly = command('ASM BWDEMO.ASM BWDEMO.COM', shell);
    assert.match(assembly, /Writing binary\.\.\.[\s\S]*Done\./, assembly);
}
assert.match(command('DIR BWDEMO.COM', shell), /BWDEMO\s+COM/, 'Disk does not contain BWDEMO.COM');

const execution = command('BWDEMO', shell);
const output = execution.replace(/^BWDEMO[\r\n]+/, '').replace(shell, '');
assert.doesNotMatch(output, /(?:^|[\r\n])BWDEMO\?(?:[\r\n]|$)/, 'CP/M-65 did not launch BWDEMO.COM');
if (saveImage) writeNewImage(saveImage, rawDisk(machine, drive.kind));
process.stdout.write(output + (output.endsWith('\n') ? '' : '\n'));
