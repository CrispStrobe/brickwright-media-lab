#!/usr/bin/env node
/** Execute ACK's separately receipted BASIC FOR regression/control suite. */
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { readArtifact } from './qualify.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const MAX_STEPS = 8_000_000;
const HASH = /^[a-f0-9]{64}$/;
const REVISION = /^[a-f0-9]{40}$/;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const CASES = {
    'integer-for': { source: 'lang/basic/test/test36.bas', expectedOutput: 'ACK integer FOR ok' },
    'integer-for-overflow': { source: 'examples/brickwright/basic-for-overflow.bas', expectedOutput: 'ACK integer FOR overflow wraps' },
    'floating-for': { source: 'lang/basic/test/test37.bas', expectedOutput: 'ACK floating FOR ok' }
};
const INPUT_PATHS = [...Object.values(CASES).map(value => value.source),
    'scripts/brickwright-basic-for.py', 'scripts/brickwright_provenance.py'].sort();
const PLATFORMS = { msdos86: 'dos', cpm: 'cpm' };

function specification(platform, name) {
    const spec = CASES[name];
    if (!spec || !Object.hasOwn(PLATFORMS, platform)) throw Error('Unknown BASIC FOR cell');
    const purpose = name === 'integer-for-overflow' ? 'known-limitation'
        : name === 'floating-for' && platform === 'cpm' ? 'unsupported-control' : 'regression';
    return { ...spec, purpose, expectedOutput: purpose === 'unsupported-control' ? 'TRAP!' : spec.expectedOutput };
}

export function validateBasicForManifest(manifest) {
    if (manifest?.schemaVersion !== 1 || manifest.stage !== 'compile' || manifest.suite !== 'basic-for') {
        throw Error('Expected BASIC FOR compile manifest schemaVersion 1');
    }
    const compiler = manifest.compiler;
    if (compiler?.provenance !== 'recorded' || !REVISION.test(compiler.revision || '') ||
        !HASH.test(compiler.ackSha256 || '') || !HASH.test(compiler.toolchainSha256 || '') ||
        !HASH.test(compiler.sourceTreeSha256 || '') || compiler.toolchainVerified !== true ||
        !Number.isSafeInteger(compiler.toolchainFileCount) || compiler.toolchainFileCount < 1 ||
        typeof compiler.dirty !== 'boolean' || typeof compiler.ackPath !== 'string' || !compiler.ackPath) {
        throw Error('Recorded compiler and verified toolchain identity are required');
    }
    const inputs = manifest.inputs;
    if (!REVISION.test(inputs?.revision || '') || !HASH.test(inputs?.sha256 || '') ||
        typeof inputs?.dirty !== 'boolean' || !Array.isArray(inputs.files) ||
        inputs.files.length !== INPUT_PATHS.length ||
        inputs.files.map(file => file.path).join('\n') !== INPUT_PATHS.join('\n')) {
        throw Error('Expected the complete canonical BASIC FOR fixture/helper inventory');
    }
    for (const file of inputs.files) {
        if (file.type !== 'file' || !Number.isSafeInteger(file.bytes) || file.bytes <= 0 ||
            !Number.isSafeInteger(file.mode) || !HASH.test(file.sha256 || '')) {
            throw Error(`Invalid fixture/helper entry: ${file.path}`);
        }
    }
    const canonical = inputs.files.map(file => Object.fromEntries(Object.entries(file).sort(([a], [b]) => a.localeCompare(b))));
    if (sha256(JSON.stringify(canonical)) !== inputs.sha256) throw Error('Fixture/helper inventory digest mismatch');
    if (!Array.isArray(manifest.cells) || manifest.cells.length !== 12) throw Error('Expected all twelve BASIC FOR cells');
    const seen = new Set();
    for (const cell of manifest.cells) {
        const spec = specification(cell.platform, cell.case);
        if (!['unoptimized', 'optimized'].includes(cell.optimization)) throw Error('Unknown optimization profile');
        const id = `${cell.platform}/${cell.case}-${cell.optimization}`;
        if (seen.has(id)) throw Error(`Duplicate cell: ${id}`);
        seen.add(id);
        if (cell.language !== 'basic' || cell.abi !== PLATFORMS[cell.platform] || cell.format !== 'com') {
            throw Error(`Language/ABI/format mismatch: ${id}`);
        }
        if (cell.purpose !== spec.purpose || cell.expectedOutput !== spec.expectedOutput) {
            throw Error(`Purpose/oracle mismatch: ${id}`);
        }
        if (cell.source?.path !== spec.source || !HASH.test(cell.source.sha256 || '') ||
            !inputs.files.some(file => file.path === spec.source && file.sha256 === cell.source.sha256)) {
            throw Error(`Fixture identity mismatch: ${id}`);
        }
        if (!['passed', 'failed'].includes(cell.compile?.status)) throw Error(`Missing compile status: ${id}`);
        if (cell.compile.status === 'passed' && (cell.compile.returnCode !== 0 || !cell.artifact)) {
            throw Error(`Inconsistent compile success: ${id}`);
        }
        if (cell.artifact && (cell.artifact.path !== `${id}.com` ||
            !Number.isSafeInteger(cell.artifact.bytes) || cell.artifact.bytes <= 0 ||
            !HASH.test(cell.artifact.sha256 || ''))) throw Error(`Invalid artifact identity: ${id}`);
        const command = cell.compile.command;
        const prefix = [compiler.ackPath, `-m${cell.platform}`,
            ...(cell.optimization === 'optimized' ? ['-O'] : []), '-o'];
        if (!Array.isArray(command) || command.length !== prefix.length + 2 ||
            !prefix.every((value, index) => command[index] === value) ||
            !String(command.at(-1)).replace(/\\/g, '/').endsWith(`/${spec.source}`) ||
            !String(command.at(-2)).replace(/\\/g, '/').endsWith('/test.com')) {
            throw Error(`Compile command mismatch: ${id}`);
        }
    }
    return manifest.cells;
}

export function gradeBasicForRun(result, report, cell) {
    const { purpose, expectedOutput } = specification(cell.platform, cell.case);
    const reasons = [];
    if (result.terminated !== true) reasons.push('guest did not terminate');
    if (result.exhausted !== false) reasons.push('instruction budget exhausted or unknown');
    if (result.exitCode !== 0) reasons.push(`guest exit code ${result.exitCode}`);
    if (!Array.isArray(report.unsupported) || report.unsupported.length) reasons.push('unsupported or unreported services');
    if (report.stdoutTruncated !== false) reasons.push('console output truncated or unknown');
    const output = String(report.stdout ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n+$/, '');
    if (output !== expectedOutput) reasons.push('guest output differs from fixture oracle');
    const observation = reasons.length ? 'failed' : purpose === 'regression' ? 'regression-pass'
        : purpose === 'known-limitation' ? 'expected-limitation' : 'expected-unsupported';
    return { status: reasons.length ? 'failed' : 'passed', observation, reasons };
}

function revision(directory, paths) {
    const get = args => spawnSync('git', ['-C', directory, ...args], { encoding: 'utf8' });
    const head = get(['rev-parse', 'HEAD']);
    const all = get(['status', '--porcelain']);
    const source = get(['status', '--porcelain', '--', ...paths]);
    return { revision: head.status === 0 ? head.stdout.trim() : null,
        dirty: all.status === 0 ? Boolean(all.stdout.trim()) : null,
        sourceDirty: source.status === 0 ? Boolean(source.stdout.trim()) : null };
}

export async function qualifyBasicFor(options) {
    const input = readFileSync(options.manifest);
    const manifest = JSON.parse(input);
    const cells = validateBasicForManifest(manifest);
    for (const file of manifest.inputs.files) {
        const path = resolve(options.ackSource, file.path);
        const stat = lstatSync(path);
        if (!stat.isFile() || stat.size !== file.bytes || (stat.mode & 0o7777) !== file.mode ||
            sha256(readFileSync(path)) !== file.sha256) throw Error(`Source identity mismatch: ${file.path}`);
    }
    const load = path => import(pathToFileURL(path).href);
    const [{ I8086Machine }, { createDos8086, DOSBOX8086_XT }, { Z80Machine, CPM64K }, { createCpm80 }] = await Promise.all([
        load(resolve(options.bwBoard, 'src/i8086-machine.js')),
        load(resolve(options.bwBoard, 'src/i8086-dos.js')),
        load(resolve(options.bwBoard, 'src/z80-machine.js')),
        load(resolve(options.brickwright, 'overlay/scratch-gui/src/lib/bw-debug/cpm-z80.js'))
    ]);
    const receipt = {
        schemaVersion: 1, stage: 'run', suite: 'basic-for', createdAt: new Date().toISOString(),
        compileManifestSha256: sha256(input), compiler: manifest.compiler, inputs: manifest.inputs,
        fixtures: revision(options.ackSource, INPUT_PATHS),
        qualifier: { ...revision(resolve(HERE, '../..'), ['projects/ack/qualify.mjs', 'projects/ack/qualify-basic-for.mjs']),
            path: 'projects/ack/qualify-basic-for.mjs', sha256: sha256(readFileSync(fileURLToPath(import.meta.url))),
            artifactReaderSha256: sha256(readFileSync(resolve(HERE, 'qualify.mjs'))) },
        runtimes: { bwBoard: revision(options.bwBoard, ['src']),
            brickwright: revision(options.brickwright, ['overlay/scratch-gui/src/lib/bw-debug/cpm-z80.js']) },
        scope: 'BASIC FOR regressions plus explicit overflow and unsupported-float controls; controls do not establish supported capabilities',
        maxSteps: MAX_STEPS, cells: []
    };
    for (const cell of cells) {
        const row = { platform: cell.platform, language: cell.language, abi: cell.abi,
            case: cell.case, optimization: cell.optimization, purpose: cell.purpose,
            expectedOutput: cell.expectedOutput, source: cell.source, artifact: cell.artifact, run: null };
        if (cell.compile.status !== 'passed') {
            row.run = { status: 'blocked', observation: 'blocked', reasons: ['compile did not pass'] };
        } else {
            try {
                const bytes = readArtifact(dirname(options.manifest), cell.artifact);
                const runtime = cell.platform === 'msdos86'
                    ? createDos8086(new I8086Machine({ ...DOSBOX8086_XT, variant: '8086' }))
                    : createCpm80(new Z80Machine(CPM64K), { blockOnKey: true });
                runtime.install();
                runtime.loadCom(bytes);
                const result = runtime.run(MAX_STEPS);
                const report = runtime.report();
                row.run = { ...gradeBasicForRun(result, report, cell), ...result, report };
            } catch (error) {
                row.run = { status: 'failed', observation: 'failed', reasons: [error.message] };
            }
        }
        receipt.cells.push(row);
    }
    receipt.regressionPasses = receipt.cells.filter(cell => cell.run.observation === 'regression-pass').length;
    receipt.expectedLimitations = receipt.cells.filter(cell => cell.run.observation === 'expected-limitation').length;
    receipt.expectedUnsupported = receipt.cells.filter(cell => cell.run.observation === 'expected-unsupported').length;
    receipt.observationsPassed = receipt.cells.every(cell => cell.run.status === 'passed');
    receipt.qualificationFailures = [];
    if (manifest.compiler.dirty) receipt.qualificationFailures.push('compiler source build was dirty');
    if (manifest.inputs.dirty || receipt.fixtures.sourceDirty !== false || receipt.fixtures.revision !== manifest.inputs.revision) {
        receipt.qualificationFailures.push('fixture/helper source needs a clean matching committed reproduction');
    }
    for (const [name, runtime] of Object.entries({ ...receipt.runtimes, qualifier: receipt.qualifier })) {
        if (!runtime.revision || runtime.sourceDirty !== false) receipt.qualificationFailures.push(`${name} executable source is dirty or unrecorded`);
    }
    receipt.passed = receipt.observationsPassed && receipt.qualificationFailures.length === 0;
    writeFileSync(options.output, `${JSON.stringify(receipt, null, 2)}\n`);
    return receipt;
}

function parseArgs(argv) {
    const options = { bwBoard: resolve(HERE, '../../../bw-board'),
        brickwright: resolve(HERE, '../../../brickwright'), ackSource: resolve(HERE, '../../../ack') };
    const flags = { '--manifest': 'manifest', '--output': 'output', '--bw-board': 'bwBoard',
        '--brickwright': 'brickwright', '--ack-source': 'ackSource' };
    for (let index = 0; index < argv.length; index++) {
        if (argv[index] === '--help') return null;
        const key = flags[argv[index]];
        if (!key || !argv[index + 1] || argv[index + 1].startsWith('--')) throw Error(`Invalid argument ${argv[index]}`);
        options[key] = argv[++index];
    }
    if (!options.manifest || !options.output) throw Error('--manifest and --output are required');
    for (const key of Object.keys(options)) options[key] = resolve(options[key]);
    if (options.manifest === options.output) throw Error('Run receipt cannot overwrite compile manifest');
    return options;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    try {
        const options = parseArgs(process.argv.slice(2));
        if (!options) console.log('Usage: node qualify-basic-for.mjs --manifest PATH --output PATH [--bw-board DIR] [--brickwright DIR] [--ack-source DIR]');
        else {
            const receipt = await qualifyBasicFor(options);
            for (const cell of receipt.cells) console.log(`${cell.run.observation.toUpperCase()} ${cell.platform}/${cell.case}/${cell.optimization}: ${cell.run.reasons.join('; ')}`);
            for (const failure of receipt.qualificationFailures) console.log(`UNQUALIFIED ${failure}`);
            console.log(`Run receipt: ${options.output}`);
            process.exitCode = receipt.passed ? 0 : 1;
        }
    } catch (error) {
        console.error(`BASIC FOR qualification: ${error.message}`);
        process.exitCode = 2;
    }
}
