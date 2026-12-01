// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

export const lessonCommand = 'echo xv6-data > first; ln first second; rm first; cat second; rm second';
const expected = '\nxv6-data\n$ ';
const stepLimit = 30_000_000;

export function verifyLesson(receipt) {
    assert.equal(receipt.firmware, 'bochs');
    assert.equal(receipt.profile, '4m');
    assert.ok(Number.isInteger(receipt.steps) && receipt.steps > 0 && receipt.steps < stepLimit);
    const serial = receipt.serial.replaceAll('\r', '');
    assert.ok(serial.includes('init: starting sh\n$ '), 'xv6 did not reach its shell');
    assert.ok(serial.endsWith(`$ ${lessonCommand}${expected}`), 'hard link readback or prompt missing');
    assert.equal(String.fromCharCode(...receipt.inputSent.map(event => event.byte)), `${lessonCommand}\r`);
    assert.ok(receipt.milestones.exec?.count > 0, 'kernel exec was not observed');
    assert.ok(receipt.userModeEntries.some(entry => (entry.cs & 3) === 3), 'user mode was not observed');
    assert.ok(receipt.postBootInterrupts.some(event => event.irq === 14), 'IDE interrupt was not observed');
}

function main() {
    const args = process.argv.slice(2);
    const imageDir = args[0] ?? process.env.XV6_DISKS;
    if (!args.length && !imageDir) {
        console.log('SKIP: xv6 disks are not built; run build.sh and pass its output directory');
        process.exitCode = 2;
        return;
    }
    assert.ok(process.env.BW_BOARD_DIR && imageDir && args.length <= 1,
        'Usage: BW_BOARD_DIR=/path/to/bw-board node proof.mjs /path/to/disks');
    const cwd = resolve(process.env.BW_BOARD_DIR);
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('XV6_')));
    const output = execFileSync(process.execPath, ['scripts/probe-xv6-stock.mjs'], {
        cwd, encoding: 'utf8', timeout: 180_000,
        env: {
            ...env,
            XV6_IMG: resolve(imageDir, 'xv6.img'),
            XV6_FIRMWARE: 'bochs',
            XV6_PROFILE: '4m',
            XV6_STEPS: String(stepLimit),
            XV6_STOP_ON_EXPECT: '1',
            XV6_COMMAND: `${lessonCommand}\r`,
            XV6_EXPECT_SERIAL: expected
        }
    });
    const receipt = JSON.parse(output);
    verifyLesson(receipt);
    process.stdout.write(output);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
