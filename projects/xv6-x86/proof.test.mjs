// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {lessonCommand, pipeExercise, verifyLesson} from './proof.mjs';

const receipt = () => ({
    firmware: 'bochs', profile: '4m', steps: 10,
    serial: `xv6...\ninit: starting sh\n$ ${lessonCommand}\nxv6-data\n$ `,
    inputSent: Array.from(`${lessonCommand}\r`, ch => ({byte: ch.charCodeAt(0)})),
    milestones: {exec: {count: 1}},
    userModeEntries: [{cs: 27}],
    postBootInterrupts: [{irq: 14}]
});

test('accepts a complete hard-link readback in the extended x86 guest', () => verifyLesson(receipt()));

test('rejects a boot or command echo without file data and a returned prompt', () => {
    const result = receipt();
    for (const ending of ['', 'xv6-data\n', 'ln: link failed\nxv6-data\n$ ']) {
        assert.throws(() => verifyLesson({...result, serial: `init: starting sh\n$ ${lessonCommand}\n${ending}`}),
            /lesson output or prompt missing/);
    }
});

test('rejects a transcript without delivered input, observed user mode, or IDE IRQ', () => {
    const result = receipt();
    assert.throws(() => verifyLesson({...result, inputSent: []}));
    assert.throws(() => verifyLesson({...result, userModeEntries: [{cs: 8}]}), /user mode/);
    assert.throws(() => verifyLesson({...result, postBootInterrupts: [{irq: 4}]}), /IDE interrupt/);
});

test('default verification runs the published disks and rejects a changed image before boot', t => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'xv6-proof-test-')));
    t.after(() => rmSync(root, {force: true, recursive: true}));
    const media = join(root, 'media');
    const board = join(root, 'board');
    mkdirSync(media);
    mkdirSync(join(board, 'scripts'), {recursive: true});
    copyFileSync(new URL('./proof.mjs', import.meta.url), join(root, 'proof.mjs'));
    const slot = file => {
        const bytes = Buffer.from([1, 2, 3]);
        writeFileSync(join(media, file), bytes);
        return {url: `media/${file}`, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex')};
    };
    writeFileSync(join(root, 'brickwright-media.json'), JSON.stringify({
        slots: {hdd: slot('xv6.img'), filesystem: slot('fs.img')}
    }));
    writeFileSync(join(board, 'scripts', 'probe-xv6-stock.mjs'), `
import assert from 'node:assert/strict';
assert.equal(process.env.XV6_IMG, ${JSON.stringify(join(media, 'xv6.img'))});
console.log(JSON.stringify(${JSON.stringify(receipt())}));
`);
    const env = {...process.env, BW_BOARD_DIR: board};
    delete env.XV6_DISKS;
    const run = () => spawnSync(process.execPath, [join(root, 'proof.mjs')], {env, encoding: 'utf8'});

    const published = run();
    assert.equal(published.status, 0, published.stdout + published.stderr);
    assert.deepEqual(JSON.parse(published.stdout), receipt());

    writeFileSync(join(media, 'fs.img'), Buffer.from([3, 2, 1]));
    const damaged = run();
    assert.equal(damaged.status, 1, damaged.stdout + damaged.stderr);
    assert.match(damaged.stderr, /published filesystem SHA-256/);
    assert.equal(damaged.stdout, '');
});

test('requires the edited byte, child reap and fresh prompt from the pipe program', () => {
    const exercise = pipeExercise('84');
    const result = {...receipt(),
        serial: 'xv6...\ninit: starting sh\n$ bwlesson\nreceived 84\nchild reaped\n$ ',
        inputSent: Array.from('bwlesson\r', ch => ({byte: ch.charCodeAt(0)}))};
    verifyLesson(result, exercise);
    assert.throws(() => verifyLesson(result, pipeExercise('42')), /lesson output/);
    assert.throws(() => verifyLesson({...result, serial: result.serial.replace('child reaped\n', '')},
        exercise), /lesson output/);
    for (const invalid of ['-1', '00', '256', 'x']) assert.throws(() => pipeExercise(invalid), /decimal byte/);
});
