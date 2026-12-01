// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';

export const prompt = 'bwb# ';

export function checkPipeline(transcript, steps) {
    const lines = transcript.replace(/\r/g, '').split('\n');
    let index = 0;
    for (const {line, stdout} of steps) {
        const command = lines.indexOf(prompt + line, index);
        assert.ok(command >= index, `UART command echo was missing or out of order: ${line}`);
        const end = lines.findIndex((value, offset) => offset > command && value.startsWith(prompt));
        assert.ok(end > command, `Shell did not return to the prompt: ${line}`);
        const actual = lines.slice(command + 1, end).filter(value => value.trim())
            .map(value => value.trim().replace(/\s+/g, ' '));
        assert.deepEqual(actual, stdout, `Unexpected guest output from ${line}`);
        index = end;
    }
}
