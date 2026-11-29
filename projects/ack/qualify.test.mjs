import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateManifest, readArtifact, gradeRun } from './qualify.mjs';

const extensions = { c: 'c', pascal: 'p', basic: 'bas', modula2: 'mod' };
const source = language => ({ path: `examples/brickwright/smoke.${extensions[language]}`, sha256: 'e'.repeat(64) });
const manifest = () => {
    const files = [...Object.values(extensions).map(extension => `examples/brickwright/smoke.${extension}`),
        'scripts/brickwright-smoke.py', 'scripts/brickwright_provenance.py'].sort()
        .map(path => ({ bytes: 42, mode: 0o644, path, sha256: 'e'.repeat(64), type: 'file' }));
    return { schemaVersion: 1, stage: 'compile',
    compiler: { provenance: 'recorded', revision: 'a'.repeat(40), ackPath: '/fake/ack',
        ackSha256: 'b'.repeat(64), toolchainSha256: 'c'.repeat(64), toolchainFileCount: 10,
        toolchainVerified: true, sourceTreeSha256: 'f'.repeat(64), dirty: false },
    inputs: { revision: 'd'.repeat(40), dirty: false,
        sha256: createHash('sha256').update(JSON.stringify(files)).digest('hex'), files },
    cells: ['msdos86', 'cpm'].flatMap(platform => Object.keys(extensions).map(language => ({
        platform, language, abi: platform === 'cpm' ? 'cpm' : 'dos', format: 'com', source: source(language),
        compile: { status: 'passed', returnCode: 0,
            command: ['/fake/ack', `-m${platform}`, ...(language === 'c' ? ['-ansi'] : []), '-O', '-o', '/fake/smoke.com', '/fake/' + source(language).path] },
        artifact: { path: `${platform}/${language}.com` }, expectedOutput: 'ACK smoke ok'
    }))) };
};

test('rejects incomplete, duplicate, or ABI-confused qualification grids', () => {
    assert.equal(validateManifest(manifest()).length, 8);
    const missing = manifest(); missing.cells.pop();
    assert.throws(() => validateManifest(missing), /eight/);
    const duplicate = manifest(); duplicate.cells[7] = duplicate.cells[0];
    assert.throws(() => validateManifest(duplicate), /duplicate/);
    const wrongAbi = manifest(); wrongAbi.cells[4].abi = 'dos';
    assert.throws(() => validateManifest(wrongAbi), /ABI/);
    const wrongOracle = manifest(); wrongOracle.cells[0].expectedOutput = '';
    assert.throws(() => validateManifest(wrongOracle), /oracle/);
    const unknownCompiler = manifest(); unknownCompiler.compiler.provenance = 'unrecorded';
    assert.throws(() => validateManifest(unknownCompiler), /Recorded compiler/);
    const missingCompiler = manifest(); delete missingCompiler.compiler;
    assert.throws(() => validateManifest(missingCompiler), /Recorded compiler/);
    const mixedToolchain = manifest(); mixedToolchain.compiler.toolchainVerified = false;
    assert.throws(() => validateManifest(mixedToolchain), /toolchain/);
    const missingSource = manifest(); delete missingSource.cells[0].source;
    assert.throws(() => validateManifest(missingSource), /fixture identity/);
    const falseHash = manifest(); falseHash.cells[0].source.sha256 = 'a'.repeat(64);
    assert.throws(() => validateManifest(falseHash), /fixture identity/);
    const wrongSource = manifest(); wrongSource.cells[1].source.path = 'examples/brickwright/smoke.c';
    assert.throws(() => validateManifest(wrongSource), /fixture identity/);
    const wrongBinary = manifest(); wrongBinary.cells[1].artifact.path = 'msdos86/c.com';
    assert.throws(() => validateManifest(wrongBinary), /artifact path/);
    const wrongCommand = manifest(); wrongCommand.cells[4].compile.command[1] = '-mmsdos86';
    assert.throws(() => validateManifest(wrongCommand), /Compile command/);
    const modifiedInput = manifest(); modifiedInput.inputs.files[0].sha256 = 'b'.repeat(64);
    assert.throws(() => validateManifest(modifiedInput), /inventory digest/);
});

test('correct output alone cannot turn a failed guest into a pass', () => {
    const result = { terminated: true, exhausted: false, exitCode: 0 };
    const report = { stdout: 'ACK smoke ok\r\n', stdoutTruncated: false, unsupported: [] };
    assert.equal(gradeRun(result, report).status, 'passed');
    for (const change of [{ terminated: false }, { exhausted: true }, { exitCode: 1 }]) {
        assert.equal(gradeRun({ ...result, ...change }, report).status, 'failed');
    }
    for (const change of [{ stdout: '' }, { stdout: 'ACK smoke ok\nfile OUTPUT: close error\n' },
        { stdoutTruncated: true }, { unsupported: [{ fn: 99, count: 1 }] }, { unsupported: undefined }]) {
        assert.equal(gradeRun(result, { ...report, ...change }).status, 'failed');
    }
});

test('artifact integrity and containment reject stale bytes and escaping symlinks', () => {
    const directory = mkdtempSync(join(tmpdir(), 'ack-qualification-'));
    try {
        const artifacts = join(directory, 'artifacts');
        mkdirSync(artifacts);
        const bytes = Buffer.from([0xcd, 0x20]);
        writeFileSync(join(artifacts, 'probe.com'), bytes);
        const artifact = { path: 'probe.com', bytes: 2, sha256: createHash('sha256').update(bytes).digest('hex') };
        assert.deepEqual(readArtifact(artifacts, artifact), new Uint8Array(bytes));
        assert.throws(() => readArtifact(artifacts, { ...artifact, bytes: 3 }), /mismatch/);
        writeFileSync(join(artifacts, 'probe.com'), Buffer.from([0xcd, 0x21]));
        assert.throws(() => readArtifact(artifacts, artifact), /mismatch/);
        writeFileSync(join(directory, 'outside.com'), bytes);
        symlinkSync(join(directory, 'outside.com'), join(artifacts, 'outside.com'));
        assert.throws(() => readArtifact(artifacts, { ...artifact, path: 'outside.com' }), /escapes/);
        assert.throws(() => readArtifact(artifacts, { ...artifact, path: join(artifacts, 'probe.com') }), /relative/);
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
});
