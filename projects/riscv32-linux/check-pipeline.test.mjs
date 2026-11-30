// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import test from 'node:test';
import {checkPipeline} from './check-pipeline.mjs';

const steps = [
    {line: 'busybox cat counts', stdout: ['2 alpha', '2 beta', '1 gamma']},
    {line: 'busybox wc -l words counts', stdout: ['5 words', '3 counts', '8 total']}
];
const trace = [
    'bwb# busybox cat counts', '   2 alpha', '   2 beta', '   1 gamma',
    'bwb# busybox wc -l words counts', ' 5 words', ' 3 counts', ' 8 total', 'bwb# '
].join('\r\n');

test('accepts guest stdout with terminal line endings and applet padding', () => {
    checkPipeline(trace, steps);
});

test('rejects a wrong count, a command echo with no answer, and a missing final prompt', () => {
    assert.throws(() => checkPipeline(trace.replace('2 beta', '3 beta'), steps), /Unexpected guest output/);
    assert.throws(() => checkPipeline(trace.replace('   1 gamma\r\n', ''), steps), /Unexpected guest output/);
    assert.throws(() => checkPipeline(trace.replace(/bwb# $/, ''), steps), /did not return to the prompt/);
});
