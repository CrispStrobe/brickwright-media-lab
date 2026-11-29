#!/usr/bin/env node
/**
 * Bounded, read-only observation of the preserved ACK BASIC floating FOR case.
 * An empty test37.bas.d is an explicit retained-compiler diagnostic control;
 * that mounted-file observation does not qualify standalone compiler output.
 * This script neither compiles code nor changes a guest, engine, pin or gate.
 */
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ENGINE = 'f9164caa06d037f5709325534861641cc3ddad7f';
const SOURCE_SHA = '0148829065de2318fdf12a99da01b1877154710d4ed4d67aa8552db6b1ee45da';
const SOURCE_PATH = 'lang/basic/test/test37.bas';
const SIDECAR = 'test37.bas.d';
const MAX_STEPS = 100_000;
const MAX_SAMPLES = 8;
const SEGMENT = 0x0800;
const ADF8_BYTES = '89e39bdd47029bdc470a9bdd5f0a9bc3';
const FIXTURES = {
    candidate: {
        compilerRevision: '3c843306b4645dad1a56c3616bcba8689bc03169',
        inputRevision: '3c843306b4645dad1a56c3616bcba8689bc03169',
        bytes: 22_152,
        hashes: {
            unoptimized: '5ee10bd3a121479b251609d322bf831c02d6276a542b6758ad955358b643893c',
            optimized: '5ee10bd3a121479b251609d322bf831c02d6276a542b6758ad955358b643893c'
        },
        layout: {lineCounter: 0x5a16, loopVariable: 0x4ea0, counter: 0x5796,
            body: 0x314, increment: 0x299, adf8: 0x3b5c, firstIntegerLine: 0x543}
    },
    retained: {
        compilerRevision: '7afa32a0a0f13e865fa2e8104e442689005cd627',
        inputRevision: '3c843306b4645dad1a56c3616bcba8689bc03169',
        bytes: 22_120,
        hashes: {
            unoptimized: 'e4081093210340f2e55d1d72e2db74ca3d96a6e4094d696bc87016789807d8ce',
            optimized: '0a6f221367f01d404077364857eba30aafc91ae6ea956a3b26b257199890e626'
        },
        layout: {lineCounter: 0x584e, loopVariable: 0x4e80, counter: 0x5776,
            body: 0x328, increment: 0x2ad, adf8: 0x3b40, firstIntegerLine: 0x557}
    }
};
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const hex16 = n => n.toString(16).padStart(4, '0');

function parseArgs(args) {
    const flags = {'--bw-board': 'bwBoard', '--candidate': 'candidate',
        '--retained': 'retained', '--source': 'source', '--output': 'output'};
    const options = {};
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--help' && args.length === 1) return null;
        const key = flags[args[i]];
        if (!key || options[key] || !args[i + 1] || args[i + 1].startsWith('--')) {
            throw Error(`Invalid or duplicate argument: ${args[i]}`);
        }
        options[key] = resolve(args[++i]);
    }
    for (const key of Object.values(flags)) {
        if (!options[key]) throw Error(`Missing required --${key === 'bwBoard' ? 'bw-board' : key}`);
    }
    return options;
}

function verify(record) {
    const reasons = [];
    const {result, report, observation, calls} = record;
    if (record.observerError) reasons.push(record.observerError);
    if (result?.terminated !== false || result?.exhausted !== true || result?.steps !== MAX_STEPS) {
        reasons.push('guest did not reproduce bounded nontermination');
    }
    if (report.stdout !== '' || report.stdoutTruncated !== false) reasons.push('unexpected or truncated stdout');
    if (!Array.isArray(report.unsupported) || report.unsupported.length) reasons.push('unsupported DOS/BIOS services');
    if (observation.basicLinesExecuted.join(',') !== '20,30,40') reasons.push('unexpected BASIC execution path');
    if (observation.firstIntegerLineExecutions !== 0) reasons.push('reached the first integer FOR statement');
    if (observation.loopBodyExecutions < 10 || observation.addF8Executions < 10) reasons.push('too few observed loop iterations');
    for (const sample of [...observation.loopSamples, observation.lastLoopSample]) {
        if (!sample || sample.doubleValue.hex !== '000000000000f83f') reasons.push('D# changed from 1.5');
    }
    if (observation.storeSamples.length !== MAX_SAMPLES || observation.storeSamples.some(sample =>
        sample.before.destination.hex !== '000000000000f83f' ||
        sample.before.argument.hex !== '000000000000e03f' ||
        sample.after.destination.hex !== sample.before.destination.hex || sample.cycles <= 0)) {
        reasons.push('the executed floating addition/store did not reproduce unchanged 1.5 + 0.5');
    }
    const opens = calls.filter(call => call.before.ah === 0x3d);
    if (record.fixture === 'retained') {
        if (opens.length !== 1 || opens[0].before.ax !== 0x3d00 || opens[0].path !== SIDECAR ||
            opens[0].pathTruncated || opens[0].after.carry !== false || opens[0].after.ax !== 5) {
            reasons.push('retained sidecar control did not match the expected successful open');
        }
    } else if (opens.length) reasons.push('candidate unexpectedly opened a file');
    return {expectedDiagnosticReproduced: reasons.length === 0, reasons};
}

async function diagnose(options) {
    const git = (...args) => execFileSync('git', ['-C', options.bwBoard, ...args], {encoding: 'utf8'}).trim();
    const revision = git('rev-parse', 'HEAD');
    if (revision !== ENGINE) throw Error(`Expected engine ${ENGINE}, got ${revision}`);
    if (git('status', '--porcelain', '--', 'src')) throw Error('Engine executable source must be clean');
    const source = readFileSync(options.source);
    if (sha256(source) !== SOURCE_SHA) throw Error('Unexpected BASIC source fixture');
    const sourceLines = new Set([...source.toString('utf8').matchAll(/^(\d+) /gm)].map(match => Number(match[1])));
    const [{I8086Machine}, {createDos8086, DOSBOX8086_XT}, {disasmI8086}] = await Promise.all([
        import(pathToFileURL(resolve(options.bwBoard, 'src/i8086-machine.js')).href),
        import(pathToFileURL(resolve(options.bwBoard, 'src/i8086-dos.js')).href),
        import(pathToFileURL(resolve(options.bwBoard, 'src/i8086-disasm.js')).href)
    ]);
    const records = [];
    for (const [name, fixture] of Object.entries(FIXTURES)) {
        const manifestBytes = readFileSync(resolve(options[name], 'manifest.json'));
        const manifest = JSON.parse(manifestBytes);
        if (manifest.compiler?.revision !== fixture.compilerRevision ||
            manifest.inputs?.revision !== fixture.inputRevision ||
            manifest.compiler.dirty !== false || manifest.inputs.dirty !== false) {
            throw Error(`Unexpected ${name} compiler/input manifest`);
        }
        for (const optimization of ['unoptimized', 'optimized']) {
            const artifactPath = `msdos86/floating-for-${optimization}.com`;
            const bytes = readFileSync(resolve(options[name], artifactPath));
            const expectedHash = fixture.hashes[optimization];
            if (bytes.length !== fixture.bytes || sha256(bytes) !== expectedHash) throw Error(`Unexpected ${name}/${artifactPath}`);
            const cells = manifest.cells.filter(cell => cell.platform === 'msdos86' &&
                cell.case === 'floating-for' && cell.optimization === optimization);
            if (cells.length !== 1 || cells[0].source?.path !== SOURCE_PATH ||
                cells[0].source.sha256 !== SOURCE_SHA || cells[0].artifact?.path !== artifactPath ||
                cells[0].artifact.sha256 !== expectedHash || cells[0].artifact.bytes !== bytes.length ||
                cells[0].compile?.status !== 'passed') throw Error(`Manifest cell differs from ${name}/${artifactPath}`);
            const layout = fixture.layout;
            if (bytes.subarray(layout.adf8 - 0x100, layout.adf8 - 0x100 + 16).toString('hex') !== ADF8_BYTES) {
                throw Error('Observed .adf8 bytes differ from the inspected runtime routine');
            }
            const markers = new Map();
            for (let i = 0; i + 5 < bytes.length; i++) {
                if (bytes[i] === 0xc7 && bytes[i + 1] === 0x06 &&
                    bytes.readUInt16LE(i + 2) === layout.lineCounter && sourceLines.has(bytes.readUInt16LE(i + 4))) {
                    markers.set(i + 0x100, bytes.readUInt16LE(i + 4));
                }
            }
            if (markers.get(layout.body) !== 40 || markers.get(layout.firstIntegerLine) !== 160) {
                throw Error('BASIC source-line locations differ from the inspected artifact');
            }
            const mounted = name === 'retained';
            const machine = new I8086Machine({...DOSBOX8086_XT, variant: '8086'});
            const dos = createDos8086(machine, {files: mounted ? new Map([[SIDECAR, new Uint8Array()]]) : new Map()});
            const memory = (segment, offset, length) => Buffer.from(Array.from({length}, (_, i) =>
                machine._read(((segment << 4) + ((offset + i) & 0xffff)) & 0xfffff)));
            const realValue = (segment, offset) => {
                const value = memory(segment, offset, 8);
                return {hex: value.toString('hex'), doubleLE: value.readDoubleLE()};
            };
            const calls = [];
            const service = dos.service.bind(dos);
            dos.service = () => {
                const before = {ax: machine.cpu.ax, ah: machine.cpu.ah, ds: machine.cpu.ds, dx: machine.cpu.dx};
                const interrupt = service();
                if (interrupt === 0x21 && [0x3d, 0x3e, 0x4c].includes(before.ah)) {
                    if (calls.length >= 32) throw Error('DOS call trace budget exceeded');
                    let path;
                    if (before.ah === 0x3d) {
                        const raw = memory(before.ds, before.dx, 128);
                        const zero = raw.indexOf(0);
                        path = {path: raw.subarray(0, zero < 0 ? 128 : zero).toString('latin1'), pathTruncated: zero < 0};
                    }
                    calls.push({interrupt, before, ...path,
                        after: {ax: machine.cpu.ax, carry: Boolean(machine.cpu.flags & 1)}});
                }
                return interrupt;
            };
            dos.install();
            dos.loadCom(bytes);
            const hits = new Map(), escapeHits = new Map(), lines = new Set();
            const observation = {basicLinesExecuted: [], firstIntegerLineExecutions: 0,
                loopBodyExecutions: 0, addF8Executions: 0, executedEscapes: 0,
                loopSamples: [], lastLoopSample: null, storeSamples: [], firstAddF8Trace: []};
            let progress = 0;
            const step = dos.step.bind(dos);
            dos.step = () => {
                progress++;
                const {cs, ip, ds, ss, bx} = machine.cpu;
                const inGuest = cs === SEGMENT;
                const opcode = inGuest ? machine._read((cs << 4) + ip) : null;
                let storeSample = null, loopSample = null, addTrace = null;
                if (inGuest && ip === layout.body) {
                    loopSample = {progress, cs: hex16(cs), ip: hex16(ip),
                        doubleValue: realValue(ds, layout.loopVariable),
                        integerCounter: memory(ds, layout.counter, 2).readInt16LE()};
                }
                if (inGuest && ip === layout.adf8 + 11 && observation.storeSamples.length < MAX_SAMPLES) {
                    storeSample = {progress, cs: hex16(cs), ip: hex16(ip), ds: hex16(ds), ss: hex16(ss), bx: hex16(bx),
                        opcodeHex: memory(cs, ip, 3).toString('hex'),
                        interpretationFromRuntimeSource: 'fstpd 10(bx)',
                        before: {destination: realValue(ds, bx + 10), argument: realValue(ds, bx + 2)}};
                }
                if (inGuest && ip >= layout.adf8 && ip <= layout.adf8 + 15 && observation.firstAddF8Trace.length < 9) {
                    const instruction = disasmI8086(a => machine._read(a & 0xfffff), (cs << 4) + ip, {ip, variant: '8086'});
                    addTrace = {progress, cs: hex16(cs), ip: hex16(ip),
                        bytes: Buffer.from(instruction.bytes).toString('hex'), disassembly: instruction.text};
                }
                // Run the original engine step once, without substituting any
                // result, flag, register, memory byte or instruction.
                const cycles = step();
                if (inGuest && cycles > 0) {
                    hits.set(ip, (hits.get(ip) ?? 0) + 1);
                    if (markers.has(ip)) lines.add(markers.get(ip));
                    if (ip === layout.firstIntegerLine) observation.firstIntegerLineExecutions++;
                    if (ip === layout.adf8) observation.addF8Executions++;
                    if (opcode >= 0xd8 && opcode <= 0xdf) {
                        observation.executedEscapes++;
                        escapeHits.set(ip, (escapeHits.get(ip) ?? 0) + 1);
                    }
                    if (loopSample) {
                        observation.loopBodyExecutions++;
                        if (observation.loopSamples.length < MAX_SAMPLES) observation.loopSamples.push(loopSample);
                        observation.lastLoopSample = loopSample;
                    }
                    if (storeSample) {
                        storeSample.cycles = cycles;
                        storeSample.after = {destination: realValue(ds, bx + 10)};
                        observation.storeSamples.push(storeSample);
                    }
                    if (addTrace) observation.firstAddF8Trace.push({...addTrace, cycles});
                }
                return cycles;
            };
            let result = null, observerError = null;
            try { result = dos.run(MAX_STEPS); } catch (error) { observerError = error.message; }
            observation.basicLinesExecuted = [...lines].sort((a, b) => a - b);
            const rank = (map, limit) => [...map].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, limit)
                .map(([ip, executions]) => {
                    const instruction = disasmI8086(a => bytes[a - 0x100] ?? 0, ip, {ip, variant: '8086'});
                    return {cs: hex16(SEGMENT), ip: hex16(ip), executions,
                        bytes: Buffer.from(instruction.bytes).toString('hex'), disassembly: instruction.text};
                });
            observation.hotInstructions = rank(hits, 16);
            observation.escapeInstructions = rank(escapeHits, 32);
            observation.finalCpu = Object.fromEntries(['cs', 'ip', 'ds', 'ss', 'sp', 'ax', 'bx', 'cx', 'dx'].map(key => [key, hex16(machine.cpu[key])]));
            const record = {fixture: name, optimization, compilerRevision: fixture.compilerRevision,
                inputRevision: fixture.inputRevision, manifestSha256: sha256(manifestBytes),
                artifactPath, bytes: bytes.length, sha256: expectedHash, compileCommand: cells[0].compile.command,
                purpose: mounted ? 'retained-floating-loop-with-sidecar-diagnostic-control' : 'candidate-standalone-floating-loop-diagnostic',
                mountedFiles: mounted ? [{name: SIDECAR, bytes: 0, sha256: sha256(new Uint8Array())}] : [],
                standaloneQualificationChanged: false, sourceLocations: {...layout, adf8Hex: ADF8_BYTES},
                result, report: dos.report(), calls, observation, ...(observerError ? {observerError} : {})};
            record.verification = verify(record);
            records.push(record);
        }
    }
    const receipt = {schemaVersion: 1, stage: 'diagnostic', createdAt: new Date().toISOString(),
        observer: {sha256: sha256(readFileSync(fileURLToPath(import.meta.url))), readOnly: true},
        engine: {repository: 'https://github.com/CrispStrobe/bw-board', revision, sourceDirty: false,
            cpuSourceSha256: sha256(readFileSync(resolve(options.bwBoard, 'src/i8086.js')))},
        sourceFixture: {path: SOURCE_PATH, bytes: source.length, sha256: SOURCE_SHA, text: source.toString('utf8')},
        maxSteps: MAX_STEPS, maxMemorySamplesPerRun: MAX_SAMPLES,
        scope: 'Observed nontermination before integer FOR code in unchanged test37 DOS binaries; the retained DATA sidecar is a diagnostic control, not standalone acceptance',
        qualificationGatesChanged: false, standaloneQualificationChanged: false,
        sourceReferences: [
            `https://github.com/CrispStrobe/bw-board/blob/${ENGINE}/src/i8086.js`,
            ...Object.values(FIXTURES).flatMap(fixture => [
                `https://github.com/CrispStrobe/ack/blob/${fixture.compilerRevision}/mach/i86/libem/fp8087.s`,
                `https://github.com/CrispStrobe/ack/blob/${fixture.compilerRevision}/lang/basic/src/gencode.c`
            ])
        ], records,
        expectedDiagnosticReproduced: records.length === 4 && records.every(record => record.verification.expectedDiagnosticReproduced)};
    writeFileSync(options.output, `${JSON.stringify(receipt, null, 2)}\n`, {flag: 'wx'});
    return receipt;
}

try {
    const options = parseArgs(process.argv.slice(2));
    if (!options) console.log('Usage: node diagnose-dos-basic-floating-final.mjs --bw-board DIR --candidate BASIC_FOR_DIR --retained BASIC_FOR_DIR --source TEST37_BAS --output FILE');
    else {
        const receipt = await diagnose(options);
        for (const record of receipt.records) {
            console.log(`${record.verification.expectedDiagnosticReproduced ? 'REPRODUCED' : 'UNEXPECTED'} ${record.fixture}/${record.optimization}: bodies=${record.observation.loopBodyExecutions}; lines=${record.observation.basicLinesExecuted}; ${record.verification.reasons.join('; ')}`);
        }
        console.log(`Diagnostic receipt: ${options.output}`);
        process.exitCode = receipt.expectedDiagnosticReproduced ? 0 : 1;
    }
} catch (error) {
    console.error(`DOS BASIC floating diagnostic: ${error.message}`);
    process.exitCode = 2;
}
