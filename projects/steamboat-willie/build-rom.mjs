// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

export const fromProject = name => readFileSync(new URL(name, import.meta.url));
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const sums = new Map(fromProject('SHA256SUMS').toString('utf8').trim().split('\n').map(line => {
    const [digest, filename] = line.split('  ');
    return [filename, digest];
}));
export function verified(name) {
    const bytes = fromProject(name);
    assert.equal(sha256(bytes), sums.get(name), `${name} SHA-256 mismatch`);
    return bytes;
}

export function buildRom() {
    // Translate assembler syntax and preserve the original decoder bytes.
    const normalized = verified('decoder.asm').toString('utf8').replace(/\r\n/g, '\n').split('\n').map(line => {
        const commentAt = line.indexOf(';');
        const code = commentAt === -1 ? line : line.slice(0, commentAt);
        const comment = commentAt === -1 ? '' : line.slice(commentAt);
        return code.replace(/^\s*\.ORG\b/, '* =')
            .replace(/(?<!\w)\.(?!byte\b)([A-Za-z][A-Za-z0-9_]*)/g, 'local_$1') + comment;
    }).join('\n');
    const work = mkdtempSync(join(tmpdir(), 'steamboat-tass-'));
    const assemble = (source, output) =>
        execFileSync(process.env.TASS64 || '64tass', ['-c', '-b', '-o', output, source], {cwd: work});
    try {
        writeFileSync(join(work, 'decoder.asm'), normalized);
        assemble('decoder.asm', 'decoder.bin');
        const decoder = readFileSync(join(work, 'decoder.bin'));
        assert.equal(sha256(decoder), '4e809a725d45e387659a103500e013011144826e538eea211011d40236385d32');
        copyFileSync(new URL('boot.asm', import.meta.url), join(work, 'boot.asm'));
        assemble('boot.asm', 'steamboat.rom');
        const rom = readFileSync(join(work, 'steamboat.rom'));
        assert.equal(rom.length, 32768);
        assert.deepEqual(rom.subarray(0x100, 0x100 + decoder.length), decoder);
        return {rom, decoder};
    } finally {
        rmSync(work, {recursive: true, force: true});
    }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
    assert.equal(process.argv.length, 3, 'Usage: node build-rom.mjs OUTPUT.rom');
    const {rom} = buildRom();
    writeFileSync(process.argv[2], rom, {flag: 'wx'});
    console.log(`${sha256(rom)}  ${process.argv[2]}`);
}
