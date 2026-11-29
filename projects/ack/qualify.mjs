#!/usr/bin/env node
/** Run the ACK fork's compile matrix on explicit DOS/CP/M service layers.
 * This is a separate qualification probe, not the shipped media manifest.
 */
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const SOURCES = { c: 'c', pascal: 'p', basic: 'bas', modula2: 'mod' };
const INPUT_PATHS = [...Object.values(SOURCES).map(extension => `examples/brickwright/smoke.${extension}`),
    'scripts/brickwright-smoke.py', 'scripts/brickwright_provenance.py'].sort();
const PLATFORMS = { msdos86: 'dos', cpm: 'cpm' };
const EXPECTED = 'ACK smoke ok';
const MAX_STEPS = 8_000_000;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export function validateManifest(manifest) {
    if (manifest.schemaVersion !== 1 || manifest.stage !== 'compile') {
        throw new Error('Expected ACK smoke compile manifest schemaVersion 1');
    }
    if (manifest.compiler?.provenance !== 'recorded' ||
        !/^[a-f0-9]{40}$/.test(manifest.compiler.revision || '') ||
        !/^[a-f0-9]{64}$/.test(manifest.compiler.ackSha256 || '') ||
        !/^[a-f0-9]{64}$/.test(manifest.compiler.toolchainSha256 || '') ||
        !/^[a-f0-9]{64}$/.test(manifest.compiler.sourceTreeSha256 || '') ||
        manifest.compiler.toolchainVerified !== true ||
        !Number.isSafeInteger(manifest.compiler.toolchainFileCount) || manifest.compiler.toolchainFileCount < 1 ||
        typeof manifest.compiler.dirty !== 'boolean') {
        throw new Error('Recorded compiler revision and verified staged toolchain identity are required');
    }
    if (!/^[a-f0-9]{40}$/.test(manifest.inputs?.revision || '') ||
        !/^[a-f0-9]{64}$/.test(manifest.inputs?.sha256 || '') ||
        typeof manifest.inputs?.dirty !== 'boolean' || !Array.isArray(manifest.inputs?.files)) {
        throw new Error('Fixture/helper source identities are required');
    }
    const inputs = manifest.inputs.files;
    if (inputs.length !== INPUT_PATHS.length || inputs.map(file => file.path).sort().join('\n') !== INPUT_PATHS.join('\n')) {
        throw new Error('Expected the complete canonical fixture/helper inventory');
    }
    for (const file of inputs) {
        if (file.type !== 'file' || !Number.isSafeInteger(file.bytes) || file.bytes <= 0 ||
            !Number.isSafeInteger(file.mode) || !/^[a-f0-9]{64}$/.test(file.sha256 || '')) {
            throw new Error(`Invalid fixture/helper inventory entry: ${file.path}`);
        }
    }
    const canonicalInputs = inputs.map(file => Object.fromEntries(Object.entries(file).sort(([a], [b]) => a.localeCompare(b))));
    if (sha256(JSON.stringify(canonicalInputs)) !== manifest.inputs.sha256) throw new Error('Fixture/helper inventory digest mismatch');
    if (!Array.isArray(manifest.cells) || manifest.cells.length !== 8) {
        throw new Error('Expected all eight language/platform cells');
    }
    const seen = new Set();
    for (const cell of manifest.cells) {
        const id = `${cell.platform}/${cell.language}`;
        if (!Object.hasOwn(PLATFORMS, cell.platform) || !Object.hasOwn(SOURCES, cell.language) || seen.has(id)) {
            throw new Error(`Unknown or duplicate cell: ${id}`);
        }
        seen.add(id);
        if (cell.abi !== PLATFORMS[cell.platform] || cell.format !== 'com') {
            throw new Error(`ABI/format mismatch: ${id}`);
        }
        if (cell.expectedOutput !== EXPECTED) throw new Error(`Unexpected fixture oracle: ${id}`);
        const sourcePath = `examples/brickwright/smoke.${SOURCES[cell.language]}`;
        if (cell.source?.path !== sourcePath || !/^[a-f0-9]{64}$/.test(cell.source.sha256 || '') ||
            !manifest.inputs.files.some(file => file.path === sourcePath && file.sha256 === cell.source.sha256)) {
            throw new Error(`Missing or mismatched fixture identity: ${id}`);
        }
        if (!['passed', 'failed'].includes(cell.compile?.status)) throw new Error(`Missing compile status: ${id}`);
        if (cell.compile.status === 'passed' && (!cell.artifact || cell.compile.returnCode !== 0)) {
            throw new Error(`Inconsistent compile success: ${id}`);
        }
        if (cell.artifact && cell.artifact.path !== `${id}.com`) throw new Error(`Unexpected artifact path: ${id}`);
        const command = cell.compile.command;
        const prefix = [manifest.compiler.ackPath, `-m${cell.platform}`,
            ...(cell.language === 'c' ? ['-ansi'] : []), '-O', '-o'];
        if (!Array.isArray(command) || command.length !== prefix.length + 2 ||
            !prefix.every((argument, index) => command[index] === argument) ||
            typeof command.at(-1) !== 'string' || !command.at(-1).replace(/\\/g, '/').endsWith(`/${sourcePath}`)) {
            throw new Error(`Compile command does not bind the language source and platform: ${id}`);
        }
    }
    return manifest.cells;
}

export function readArtifact(root, artifact) {
    if (typeof artifact?.path !== 'string' || isAbsolute(artifact.path)) throw new Error('Artifact path must be relative');
    const base = realpathSync(root);
    const path = realpathSync(resolve(base, artifact.path));
    const rel = relative(base, path);
    if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) throw new Error('Artifact escapes manifest directory');
    const bytes = readFileSync(path);
    if (bytes.length === 0 || bytes.length !== artifact.bytes || sha256(bytes) !== artifact.sha256) {
        throw new Error(`Artifact size/hash mismatch: ${artifact.path}`);
    }
    return new Uint8Array(bytes);
}

export function gradeRun(result, report) {
    const reasons = [];
    if (result.terminated !== true) reasons.push('guest did not terminate');
    if (result.exhausted !== false) reasons.push('instruction budget exhausted or unknown');
    if (result.exitCode !== 0) reasons.push(`guest exit code ${result.exitCode}`);
    if (!Array.isArray(report.unsupported) || report.unsupported.length) reasons.push('unsupported or unreported services');
    if (report.stdoutTruncated !== false) reasons.push('console output truncated or unknown');
    // Exact output rejects a correct marker followed by a runtime cleanup error.
    const output = String(report.stdout ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n+$/, '');
    if (output !== EXPECTED) reasons.push('guest output differs from fixture oracle');
    return { status: reasons.length ? 'failed' : 'passed', reasons };
}

function revision(path, sourcePaths) {
    const get = args => spawnSync('git', ['-C', path, ...args], { encoding: 'utf8' });
    const head = get(['rev-parse', 'HEAD']);
    const state = get(['status', '--porcelain']);
    const sourceState = get(['status', '--porcelain', '--', ...sourcePaths]);
    return { revision: head.status === 0 ? head.stdout.trim() : null,
        dirty: state.status === 0 ? Boolean(state.stdout.trim()) : null,
        sourceDirty: sourceState.status === 0 ? Boolean(sourceState.stdout.trim()) : null };
}

function parseArgs(argv) {
    const options = {
        bwBoard: process.env.BW_BOARD_DIR || resolve(HERE, '../../../bw-board'),
        brickwright: process.env.BRICKWRIGHT_DIR || resolve(HERE, '../../../brickwright'),
        ackSource: process.env.ACK_SOURCE_DIR || resolve(HERE, '../../../ack')
    };
    const flags = { '--manifest': 'manifest', '--output': 'output', '--bw-board': 'bwBoard', '--brickwright': 'brickwright', '--ack-source': 'ackSource' };
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--help') return null;
        const key = flags[argv[i]];
        if (!key || !argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error(`Invalid argument ${argv[i]}`);
        options[key] = argv[++i];
    }
    if (!options.manifest) throw new Error('--manifest is required');
    for (const key of Object.keys(options)) options[key] = resolve(options[key]);
    options.output ||= resolve(dirname(options.manifest), 'run-manifest.json');
    if (options.output === options.manifest) throw new Error('Run receipt cannot overwrite compile manifest');
    return options;
}

export async function qualify(options) {
    const input = readFileSync(options.manifest);
    const manifest = JSON.parse(input);
    const cells = validateManifest(manifest);
    for (const file of manifest.inputs.files) {
        const path = resolve(options.ackSource, file.path);
        const stat = lstatSync(path);
        if (!stat.isFile() || stat.size !== file.bytes || (stat.mode & 0o7777) !== file.mode || sha256(readFileSync(path)) !== file.sha256) {
            throw new Error(`Source identity mismatch: ${file.path}`);
        }
    }
    const load = path => import(pathToFileURL(path).href);
    // Import only the two CPU families, avoiding the all-device factory's deps.
    const [{ I8086Machine }, { createDos8086, DOSBOX8086_XT }, { Z80Machine, CPM64K }, { createCpm80 }] = await Promise.all([
        load(resolve(options.bwBoard, 'src/i8086-machine.js')),
        load(resolve(options.bwBoard, 'src/i8086-dos.js')),
        load(resolve(options.bwBoard, 'src/z80-machine.js')),
        load(resolve(options.brickwright, 'overlay/scratch-gui/src/lib/bw-debug/cpm-z80.js'))
    ]);
    const receipt = {
        schemaVersion: 1, stage: 'run', createdAt: new Date().toISOString(),
        compileManifestSha256: sha256(input), compiler: manifest.compiler, inputs: manifest.inputs,
        fixtures: revision(options.ackSource, INPUT_PATHS),
        runtimes: {
            bwBoard: revision(options.bwBoard, ['src']),
            brickwright: revision(options.brickwright, ['overlay/scratch-gui/src/lib/bw-debug/cpm-z80.js'])
        },
        scope: 'Integer smoke fixtures on DOS/CP-M service layers; no booted OS, browser, float, file-I/O or production endpoint claim',
        maxSteps: MAX_STEPS, cells: []
    };
    for (const cell of cells) {
        const row = { platform: cell.platform, language: cell.language, abi: cell.abi, source: cell.source, artifact: cell.artifact, run: null };
        if (cell.compile.status !== 'passed') {
            row.run = { status: 'blocked', reasons: ['compile did not pass'] };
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
                row.run = { ...gradeRun(result, report), ...result, report };
            } catch (error) {
                row.run = { status: 'failed', reasons: [error.message] };
            }
        }
        receipt.cells.push(row);
    }
    receipt.executionPassed = receipt.cells.every(cell => cell.run.status === 'passed');
    receipt.qualificationFailures = [];
    if (manifest.compiler.dirty) receipt.qualificationFailures.push('compiler source build was dirty');
    if (manifest.inputs.dirty || receipt.fixtures.sourceDirty !== false || manifest.inputs.revision !== receipt.fixtures.revision) {
        receipt.qualificationFailures.push('fixture/helper source needs a clean matching committed reproduction');
    }
    for (const [name, runtime] of Object.entries(receipt.runtimes)) {
        if (!runtime.revision || runtime.sourceDirty !== false) receipt.qualificationFailures.push(`${name} executable source is dirty or unrecorded`);
    }
    receipt.passed = receipt.executionPassed && receipt.qualificationFailures.length === 0;
    writeFileSync(options.output, `${JSON.stringify(receipt, null, 2)}\n`);
    return receipt;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    try {
        const options = parseArgs(process.argv.slice(2));
        if (!options) {
            console.log('Usage: node qualify.mjs --manifest PATH [--output PATH] [--bw-board DIR] [--brickwright DIR] [--ack-source DIR]');
        } else {
            const receipt = await qualify(options);
            for (const cell of receipt.cells) console.log(`${cell.run.status.toUpperCase()} ${cell.platform}/${cell.language}: ${cell.run.reasons.join('; ')}`);
            for (const reason of receipt.qualificationFailures) console.log(`UNQUALIFIED ${reason}`);
            console.log(`Run receipt: ${options.output}`);
            process.exitCode = receipt.passed ? 0 : 1;
        }
    } catch (error) {
        console.error(`ACK qualification: ${error.message}`);
        process.exitCode = 2;
    }
}
