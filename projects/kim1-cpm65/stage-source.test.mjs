// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import test from 'node:test';
import {drives} from './profiles.mjs';
import {stageSourceDisk} from './stage-source.mjs';

const corsham = drives.find(drive => drive.kind === 'corsham');
const cpmDisk = drive => new Uint8Array(drive.rawBytes).fill(0xe5);
const encoder = new TextEncoder();

test('writes canonical source on a copy and skips blocks used by other users', () => {
    const {bootBytes, blockSize} = corsham;
    const disk = cpmDisk(corsham);
    disk.fill(0x43, 0, bootBytes);
    disk.fill(0, bootBytes, bootBytes + 32);
    disk[bootBytes] = 3;
    disk[bootBytes + 16] = 2;
    disk[bootBytes + 2 * blockSize] = 99;
    const source = '\tlda #89\n' + '\\' + 'x'.repeat(blockSize) + '\r\nrts\r';
    const result = stageSourceDisk(disk, corsham.kind, source);
    const entry = result.subarray(bootBytes + 32, bootBytes + 64);
    const expected = encoder.encode(source.replace(/\r\n|\n|\r/g, '\r\n') + '\x1a');
    assert.deepEqual(result.subarray(0, bootBytes + 32), disk.subarray(0, bootBytes + 32));
    assert.deepEqual(entry.subarray(1, 12), encoder.encode('BWDEMO  ASM'));
    assert.equal(entry[13], expected.length % 128);
    assert.equal(entry[15], Math.ceil(expected.length / 128));
    assert.deepEqual([...entry.subarray(16, 18)], [3, 4]);
    const start = bootBytes + 3 * blockSize;
    assert.deepEqual(result.subarray(start, start + expected.length), expected);
    assert.equal(result[start + expected.length], 26);
    assert.equal(disk[bootBytes + 32], 0xe5);
    assert.equal(result[bootBytes + 2 * blockSize], 99);
    assert.throws(() => stageSourceDisk(result, corsham.kind, 'rts'), /already contains/);
});

test('stages Pascal as a separate CP/M source file without replacing the assembler input', () => {
    const disk = cpmDisk(corsham);
    const assembly = stageSourceDisk(disk, corsham.kind, 'rts');
    const pascal = stageSourceDisk(assembly, corsham.kind, 'program Demo; begin end.', 'DEMO.PAS');
    assert.deepEqual(pascal.subarray(corsham.bootBytes + 1, corsham.bootBytes + 12), encoder.encode('BWDEMO  ASM'));
    assert.deepEqual(pascal.subarray(corsham.bootBytes + 33, corsham.bootBytes + 44), encoder.encode('DEMO    PAS'));
    assert.throws(() => stageSourceDisk(pascal, corsham.kind, 'begin end.', 'DEMO.PAS'), /already contains DEMO[.]PAS/);
    for (const invalid of ['../DEMO.PAS', 'DEMO.COM', 'LONGNAME0.PAS']) {
        assert.throws(() => stageSourceDisk(disk, corsham.kind, 'begin end.', invalid), /ASM or PAS filename/);
    }
});

test('SPI allocation uses the high byte when low blocks are occupied', () => {
    const spi = drives.find(drive => drive.kind === 'spi');
    const disk = cpmDisk(spi);
    for (let block = 8; block < 256; block++) {
        const offset = spi.bootBytes + (block - 8) * 32;
        disk.fill(0, offset, offset + 32);
        disk[offset + 16] = block;
    }
    const result = stageSourceDisk(disk, spi.kind, 'rts');
    const offset = spi.bootBytes + 248 * 32;
    assert.deepEqual([...result.subarray(offset + 16, offset + 18)], [0, 1]);
    const start = spi.bootBytes + 256 * spi.blockSize;
    assert.deepEqual(result.subarray(start, start + 4), encoder.encode('rts\x1a'));
});

test('rejects invalid text, geometry, duplicate allocations and a full directory', () => {
    const disk = cpmDisk(corsham);
    const stage = source => stageSourceDisk(disk, corsham.kind, source);
    assert.throws(() => stage('   '), /ASCII text/);
    assert.throws(() => stage('λ'), /ASCII text/);
    assert.throws(() => stage('x'.repeat(16384)), /one 16 KiB extent/);
    assert.throws(() => stageSourceDisk(new Uint8Array(1), corsham.kind, 'rts'), /disk size/);
    disk.fill(0, corsham.bootBytes, corsham.bootBytes + 64);
    disk[corsham.bootBytes + 16] = 2;
    disk[corsham.bootBytes + 48] = 2;
    assert.throws(() => stage('rts'), /block allocation/);
    disk.fill(0, corsham.bootBytes, corsham.bootBytes + 128 * 32);
    assert.throws(() => stage('rts'), /directory is full/);
});
