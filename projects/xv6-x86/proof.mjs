// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';

export const lessonCommand = 'echo xv6-data > first; ln first second; rm first; cat second; rm second';
const hardLinkExercise = {command: lessonCommand, expected: '\nxv6-data\n$ '};
const stepLimit = 30_000_000;
const writeExercise = {
    command: 'cat bwstate; echo xv6-saved > bwstate; cat bwstate',
    expected: '\ncat: cannot open bwstate\nxv6-saved\n$ '
};
const reopenExercise = {command: 'cat bwstate', expected: '\nxv6-saved\n$ '};
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const publishedDir = fileURLToPath(new URL('media', import.meta.url));

function verifyPublishedDisks() {
    const {slots} = JSON.parse(readFileSync(new URL('brickwright-media.json', import.meta.url)));
    for (const [slot, filename] of [['hdd', 'xv6.img'], ['filesystem', 'fs.img']]) {
        const expected = slots[slot];
        assert.equal(expected.url, `media/${filename}`, `published ${slot} path`);
        const bytes = readFileSync(resolve(publishedDir, filename));
        assert.equal(bytes.length, expected.bytes, `published ${slot} size`);
        assert.equal(sha256(bytes), expected.sha256, `published ${slot} SHA-256`);
    }
}

export function pipeExercise(value) {
    assert.match(value, /^(0|[1-9][0-9]{0,2})$/, '--pipe expects a decimal byte from 0 to 255');
    assert.ok(Number(value) <= 255, '--pipe expects a decimal byte from 0 to 255');
    return {command: 'bwlesson', expected: `\nreceived ${value}\nchild reaped\n$ `};
}

export function verifyLesson(receipt, {command, expected} = hardLinkExercise) {
    assert.equal(receipt.firmware, 'bochs');
    assert.equal(receipt.profile, '4m');
    assert.ok(Number.isInteger(receipt.steps) && receipt.steps > 0 && receipt.steps < stepLimit);
    const serial = receipt.serial.replaceAll('\r', '');
    assert.ok(serial.includes('init: starting sh\n$ '), 'xv6 did not reach its shell');
    assert.ok(serial.endsWith(`$ ${command}${expected}`), 'lesson output or prompt missing');
    assert.equal(String.fromCharCode(...receipt.inputSent.map(event => event.byte)), `${command}\r`);
    assert.ok(receipt.milestones.exec?.count > 0, 'kernel exec was not observed');
    assert.ok(receipt.userModeEntries.some(entry => (entry.cs & 3) === 3), 'user mode was not observed');
    assert.ok(receipt.postBootInterrupts.some(event => event.irq === 14), 'IDE interrupt was not observed');
}

function runExercise({cwd, imageDir, exercise, filesystem, save}) {
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('XV6_')));
    const output = execFileSync(process.execPath, ['scripts/probe-xv6-stock.mjs'], {
        cwd, encoding: 'utf8', timeout: 180_000,
        env: {
            ...env,
            XV6_IMG: resolve(imageDir, 'xv6.img'),
            XV6_FIRMWARE: 'bochs',
            XV6_PROFILE: '4m',
            ...(filesystem ? {XV6_FS_IMG: filesystem} : {}),
            ...(save ? {XV6_SAVE_FS_IMG: save} : {}),
            XV6_STEPS: String(stepLimit),
            XV6_STOP_ON_EXPECT: '1',
            XV6_COMMAND: `${exercise.command}\r`,
            XV6_EXPECT_SERIAL: exercise.expected
        }
    });
    const receipt = JSON.parse(output);
    verifyLesson(receipt, exercise);
    return receipt;
}

function saveAndReopen(options, save) {
    const originalPath = resolve(options.imageDir, 'fs.img');
    const original = readFileSync(originalPath);
    const before = sha256(original);
    const write = runExercise({...options, exercise: writeExercise, save});
    const saved = readFileSync(save);
    const after = sha256(saved);
    assert.equal(saved.length, original.length, 'the saved disk must retain the raw media size');
    assert.equal(write.slaveImage.sha256, before, 'write session must start from the original disk');
    assert.equal(write.savedFilesystem.sha256, after, 'saved disk must match the emulator export');
    assert.notEqual(after, before, 'guest write must change the filesystem');

    const reopen = runExercise({...options, exercise: reopenExercise, filesystem: save});
    assert.equal(reopen.slaveImage.sha256, after, 'the fresh machine must mount the exported disk');
    assert.equal(reopen.image.sha256, write.image.sha256, 'the fresh machine must use the same boot disk');
    assert.equal(sha256(readFileSync(originalPath)), before, 'the original disk must remain intact');
    return {write, reopen};
}

function main() {
    const {positionals, values} = parseArgs({
        options: {pipe: {type: 'string'}, 'save-reopen': {type: 'string'}},
        allowPositionals: true
    });
    const save = values['save-reopen'];
    const exercise = values.pipe === undefined ? hardLinkExercise : pipeExercise(values.pipe);
    const imageDir = resolve(positionals[0] ?? (process.env.XV6_DISKS || publishedDir));
    assert.ok(process.env.BW_BOARD_DIR && positionals.length <= 1,
        'Usage: BW_BOARD_DIR=/path/to/bw-board node proof.mjs [disks-directory] [--pipe BYTE | --save-reopen FILE]');
    assert.ok(save === undefined || (save && values.pipe === undefined),
        '--save-reopen requires an output file and cannot be combined with --pipe');
    if (imageDir === publishedDir) verifyPublishedDisks();
    const options = {cwd: resolve(process.env.BW_BOARD_DIR), imageDir, exercise};
    const receipt = save ? saveAndReopen(options, resolve(save)) : runExercise(options);
    console.log(JSON.stringify(receipt, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
