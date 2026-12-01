// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {lessonCommand, verifyLesson} from './proof.mjs';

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
            /hard link readback or prompt missing/);
    }
});

test('rejects a transcript without delivered input, observed user mode, or IDE IRQ', () => {
    const result = receipt();
    assert.throws(() => verifyLesson({...result, inputSent: []}));
    assert.throws(() => verifyLesson({...result, userModeEntries: [{cs: 8}]}), /user mode/);
    assert.throws(() => verifyLesson({...result, postBootInterrupts: [{irq: 4}]}), /IDE interrupt/);
});
