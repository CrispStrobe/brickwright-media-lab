#!/usr/bin/env node
/**
 * Observe the original ACK DOS BASIC startup dependency with unchanged guests.
 * The empty DATA file is an explicit diagnostic control, not qualification of
 * the retained compiler's standalone COM output. No compiler or engine is built.
 */
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ENGINE = 'f9164caa06d037f5709325534861641cc3ddad7f';
const INPUTS = '4c4250cf8b02f724d8565f2fd86846278af1e777';
const MAX_STEPS = 100_000;
const MAX_CALLS = 32;
const SIDECAR = 'smoke.bas.d';
const FIXTURES = {
    'consumer-pin': {
        revision: '7afa32a0a0f13e865fa2e8104e442689005cd627', bytes: 19_992,
        sha256: '6d3a1a491f8e66a6e35c027157e712f485bfa7b566922188330d6746b04c009d'
    },
    'fork-head': {
        revision: INPUTS, bytes: 20_256,
        sha256: '5398bcc7370ccc38b53c05b49ce434882c844abd9f1c52b1dcfa8e48ef9a4ada'
    }
};
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

function parseArgs(args) {
    const flags = {'--bw-board': 'bwBoard', '--matrix': 'matrix', '--output': 'output'};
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
        if (!options[key]) throw Error('--bw-board DIR, --matrix DIR and --output FILE are required');
    }
    return options;
}

function verify(record) {
    const reasons = [];
    const retained = record.fixture === 'consumer-pin';
    const sidecar = record.mountedFiles.length !== 0;
    const startupFailure = retained && !sidecar;
    const wantedExit = startupFailure ? 255 : 0;
    const wantedOutput = startupFailure ? 'LINE 0:ERROR 28: File not found\r\n' : 'ACK smoke ok\r\n';
    const {result, report, calls} = record;
    if (record.observerError) reasons.push(record.observerError);
    if (result?.terminated !== true) reasons.push('guest did not terminate');
    if (result?.exhausted !== false) reasons.push('instruction budget exhausted or unknown');
    if (result?.exitCode !== wantedExit) reasons.push(`expected exit ${wantedExit}`);
    if (report.stdout !== wantedOutput) reasons.push('output differs from the exact diagnostic oracle');
    if (report.stdoutTruncated !== false) reasons.push('output truncated or unknown');
    if (!Array.isArray(report.unsupported) || report.unsupported.length) reasons.push('unsupported services');
    const opens = calls.filter(call => call.before.ah === 0x3d);
    if (retained) {
        if (opens.length !== 1 || opens[0].before.ax !== 0x3d00 || opens[0].path !== SIDECAR ||
            opens[0].pathTruncated || opens[0].after.carry !== !sidecar ||
            opens[0].after.ax !== (sidecar ? 5 : 2)) {
            reasons.push('retained DATA-sidecar open did not match the expected call/result');
        }
    } else if (opens.length) reasons.push('candidate unexpectedly opened a file');
    const exits = calls.filter(call => call.before.ah === 0x4c);
    if (exits.length !== 1 || exits[0].before.ax !== (0x4c00 | wantedExit)) {
        reasons.push('DOS termination call did not match the expected exit');
    }
    return {passed: reasons.length === 0, reasons};
}

async function diagnose(options) {
    const git = (...args) => execFileSync('git', ['-C', options.bwBoard, ...args], {encoding: 'utf8'}).trim();
    const revision = git('rev-parse', 'HEAD');
    if (revision !== ENGINE) throw Error(`Expected engine ${ENGINE}, got ${revision}`);
    if (git('status', '--porcelain', '--', 'src')) throw Error('Engine executable source must be clean');
    const [{I8086Machine}, {createDos8086, DOSBOX8086_XT}] = await Promise.all([
        import(pathToFileURL(resolve(options.bwBoard, 'src/i8086-machine.js')).href),
        import(pathToFileURL(resolve(options.bwBoard, 'src/i8086-dos.js')).href)
    ]);
    const records = [];
    for (const [name, fixture] of Object.entries(FIXTURES)) {
        const artifactPath = `${name}/msdos86/basic.com`;
        const bytes = readFileSync(resolve(options.matrix, artifactPath));
        if (bytes.length !== fixture.bytes || sha256(bytes) !== fixture.sha256) {
            throw Error(`Unexpected original artifact: ${artifactPath}`);
        }
        for (const mountedSidecar of [false, true]) {
            const machine = new I8086Machine({...DOSBOX8086_XT, variant: '8086'});
            const files = mountedSidecar ? new Map([[SIDECAR, new Uint8Array()]]) : new Map();
            const dos = createDos8086(machine, {files});
            const calls = [];
            const service = dos.service.bind(dos);
            const pathAt = (seg, off) => {
                let path = '';
                for (let i = 0; i < 128; i++) {
                    const byte = machine._read(((seg << 4) + ((off + i) & 0xffff)) & 0xfffff);
                    if (!byte) return {path, pathTruncated: false};
                    path += String.fromCharCode(byte);
                }
                return {path, pathTruncated: true};
            };
            dos.service = () => {
                const before = {ax: machine.cpu.ax, ah: machine.cpu.ah, al: machine.cpu.al,
                    bx: machine.cpu.bx, cx: machine.cpu.cx, dx: machine.cpu.dx, ds: machine.cpu.ds};
                // The original service runs unmodified. File-open does not
                // change the path buffer; inspect its saved DS:DX afterwards.
                const interrupt = service();
                if (interrupt === 0x21 && [0x3d, 0x3e, 0x4c].includes(before.ah)) {
                    if (calls.length === MAX_CALLS) throw Error('Trace call budget exceeded');
                    calls.push({interrupt, before,
                        ...(before.ah === 0x3d ? pathAt(before.ds, before.dx) : {}),
                        after: {ax: machine.cpu.ax, carry: Boolean(machine.cpu.flags & 1)}});
                }
                return interrupt;
            };
            dos.install();
            dos.loadCom(bytes);
            let result = null, observerError = null;
            try { result = dos.run(MAX_STEPS); }
            catch (error) { observerError = error.message; }
            const record = {
                fixture: name, compilerRevision: fixture.revision, artifactPath,
                bytes: bytes.length, sha256: fixture.sha256,
                purpose: mountedSidecar ? 'sidecar-dependency-control'
                    : name === 'consumer-pin' ? 'standalone-baseline-failure' : 'standalone-candidate-comparison',
                mountedFiles: mountedSidecar ? [{name: SIDECAR, bytes: 0, sha256: sha256(new Uint8Array())}] : [],
                standaloneQualificationChanged: false,
                result, calls, report: dos.report(), ...(observerError ? {observerError} : {})
            };
            record.verification = verify(record);
            records.push(record);
        }
    }
    const receipt = {
        schemaVersion: 1, stage: 'diagnostic', createdAt: new Date().toISOString(),
        observer: {sha256: sha256(readFileSync(fileURLToPath(import.meta.url))), readOnly: true},
        engine: {repository: 'https://github.com/CrispStrobe/bw-board', revision, sourceDirty: false},
        sourceFixtureRevision: INPUTS, maxSteps: MAX_STEPS, maxRecordedCallsPerRun: MAX_CALLS,
        scope: 'Causal DATA-sidecar diagnostic on unchanged original DOS BASIC binaries; mounted-sidecar observations do not qualify standalone compiler output',
        standaloneQualificationChanged: false, records,
        diagnosticPassed: records.length === 4 && records.every(record => record.verification.passed)
    };
    // Raw observations are immutable: callers supply a fresh output path.
    writeFileSync(options.output, `${JSON.stringify(receipt, null, 2)}\n`, {flag: 'wx'});
    return receipt;
}

try {
    const options = parseArgs(process.argv.slice(2));
    if (!options) console.log('Usage: node diagnose-dos-basic-data.mjs --bw-board DIR --matrix DIR --output FILE');
    else {
        const receipt = await diagnose(options);
        for (const record of receipt.records) {
            console.log(`${record.verification.passed ? 'EXPECTED' : 'UNEXPECTED'} ${record.fixture} ${record.purpose}: exit=${record.result?.exitCode}; ${record.verification.reasons.join('; ')}`);
        }
        console.log(`Diagnostic receipt: ${options.output}`);
        process.exitCode = receipt.diagnosticPassed ? 0 : 1;
    }
} catch (error) {
    console.error(`DOS BASIC sidecar diagnostic: ${error.message}`);
    process.exitCode = 2;
}
