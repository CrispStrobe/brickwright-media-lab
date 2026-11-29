import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { validateBasicForManifest, gradeBasicForRun } from './qualify-basic-for.mjs';

const CASES = [
    ['integer-for', 'lang/basic/test/test36.bas', 'ACK integer FOR ok'],
    ['integer-for-overflow', 'examples/brickwright/basic-for-overflow.bas', 'ACK integer FOR overflow wraps'],
    ['floating-for', 'lang/basic/test/test37.bas', 'ACK floating FOR ok']
];
function manifest() {
    const files = [...CASES.map(row => row[1]), 'scripts/brickwright-basic-for.py', 'scripts/brickwright_provenance.py']
        .sort().map(path => ({ bytes: 42, mode: 0o644, path, sha256: 'e'.repeat(64), type: 'file' }));
    return { schemaVersion: 1, stage: 'compile', suite: 'basic-for',
        compiler: { provenance: 'recorded', revision: 'a'.repeat(40), ackPath: '/toolchain/bin/ack',
            ackSha256: 'b'.repeat(64), toolchainSha256: 'c'.repeat(64), sourceTreeSha256: 'd'.repeat(64),
            toolchainVerified: true, toolchainFileCount: 134, dirty: false },
        inputs: { revision: 'f'.repeat(40), dirty: false, files,
            sha256: createHash('sha256').update(JSON.stringify(files)).digest('hex') },
        cells: ['msdos86', 'cpm'].flatMap(platform => CASES.flatMap(([name, path, oracle]) =>
            ['unoptimized', 'optimized'].map(optimization => {
                const id = `${platform}/${name}-${optimization}`;
                const control = name === 'floating-for' && platform === 'cpm';
                return { platform, case: name, optimization, language: 'basic', abi: platform === 'cpm' ? 'cpm' : 'dos',
                    format: 'com', source: { path, sha256: 'e'.repeat(64) },
                    purpose: control ? 'unsupported-control' : name === 'integer-for-overflow' ? 'known-limitation' : 'regression',
                    expectedOutput: control ? 'TRAP!' : oracle,
                    artifact: { path: `${id}.com`, bytes: 42, sha256: 'b'.repeat(64) },
                    compile: { status: 'passed', returnCode: 0, command: ['/toolchain/bin/ack', `-m${platform}`,
                        ...(optimization === 'optimized' ? ['-O'] : []), '-o', `/temporary/${id}/test.com`, `/source/${path}`] } };
            }))) };
}

test('the regression suite cannot silently omit cells or promote unsupported controls', () => {
    assert.equal(validateBasicForManifest(manifest()).length, 12);
    const missing = manifest(); missing.cells.pop();
    assert.throws(() => validateBasicForManifest(missing), /twelve/);
    const duplicate = manifest(); duplicate.cells[11] = duplicate.cells[0];
    assert.throws(() => validateBasicForManifest(duplicate), /Duplicate/);
    const promoted = manifest(); promoted.cells[10].purpose = 'regression';
    assert.throws(() => validateBasicForManifest(promoted), /Purpose\/oracle/);
    const falseOracle = manifest(); falseOracle.cells[6].expectedOutput = 'TRAP!';
    assert.throws(() => validateBasicForManifest(falseOracle), /Purpose\/oracle/);
    const wrongAbi = manifest(); wrongAbi.cells[6].abi = 'dos';
    assert.throws(() => validateBasicForManifest(wrongAbi), /ABI/);
});

test('provenance, exact fixture inventory, artifacts and optimization arguments are required', () => {
    const toolchain = manifest(); toolchain.compiler.toolchainVerified = false;
    assert.throws(() => validateBasicForManifest(toolchain), /toolchain/);
    const staleFixture = manifest(); staleFixture.cells[0].source.sha256 = 'a'.repeat(64);
    assert.throws(() => validateBasicForManifest(staleFixture), /Fixture identity/);
    const inventory = manifest(); inventory.inputs.files[0].sha256 = 'a'.repeat(64);
    assert.throws(() => validateBasicForManifest(inventory), /inventory digest/);
    const missingInput = manifest(); missingInput.inputs.files.pop();
    assert.throws(() => validateBasicForManifest(missingInput), /inventory/);
    const artifact = manifest(); artifact.cells[0].artifact.path = artifact.cells[1].artifact.path;
    assert.throws(() => validateBasicForManifest(artifact), /artifact identity/);
    const swappedCommand = manifest(); swappedCommand.cells[0].compile.command = swappedCommand.cells[1].compile.command;
    assert.throws(() => validateBasicForManifest(swappedCommand), /command/);
    const absentArtifact = manifest(); absentArtifact.cells[0].artifact = null;
    assert.throws(() => validateBasicForManifest(absentArtifact), /compile success/);
});

test('a runtime trap is an unsupported control observation, never an integer regression pass', () => {
    const result = { terminated: true, exhausted: false, exitCode: 0 };
    const report = { stdout: 'TRAP!\r\n', stdoutTruncated: false, unsupported: [] };
    const integer = gradeBasicForRun(result, report, { platform: 'cpm', case: 'integer-for' });
    assert.equal(integer.status, 'failed');
    assert.equal(integer.observation, 'failed');
    const float = gradeBasicForRun(result, report, { platform: 'cpm', case: 'floating-for' });
    assert.equal(float.status, 'passed');
    assert.equal(float.observation, 'expected-unsupported');
    const overflow = gradeBasicForRun(result, { ...report, stdout: 'ACK integer FOR overflow wraps\n' },
        { platform: 'msdos86', case: 'integer-for-overflow' });
    assert.equal(overflow.observation, 'expected-limitation');
});

test('correct output cannot hide cleanup errors, nontermination or unreported service behavior', () => {
    const cell = { platform: 'cpm', case: 'integer-for' };
    const result = { terminated: true, exhausted: false, exitCode: 0 };
    const report = { stdout: 'ACK integer FOR ok\r\n', stdoutTruncated: false, unsupported: [] };
    assert.equal(gradeBasicForRun(result, report, cell).observation, 'regression-pass');
    for (const change of [{ terminated: false }, { exhausted: true }, { exitCode: 103 }]) {
        assert.equal(gradeBasicForRun({ ...result, ...change }, report, cell).status, 'failed');
    }
    for (const change of [{ stdout: 'ACK integer FOR ok\nTRAP!' }, { stdoutTruncated: true },
        { unsupported: undefined }, { unsupported: [{ fn: 255, count: 1 }] }]) {
        assert.equal(gradeBasicForRun(result, { ...report, ...change }, cell).status, 'failed');
    }
});
