// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const fromProject = filename => readFileSync(new URL(filename, import.meta.url));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const manifest = JSON.parse(fromProject('brickwright-media.json'));

function verified(filename, checksum) {
    const bytes = fromProject(filename);
    assert.match(checksum, /^[a-f0-9]{64}$/, `Expected a pinned SHA-256 for ${filename}`);
    assert.equal(sha256(bytes), checksum, `${filename} SHA-256 mismatch`);
    return bytes;
}

const compiler = manifest.slots.exe;
const tools = new Map([
    [compiler.file, verified(compiler.file, compiler.sha256)],
    ...Object.entries(manifest.mount).map(([name, ref]) => [name, verified(name, ref.sha256)])
]);
verified('license.txt', '991ff43f5d874c22866ca8891e07cd16893a4f5597155ad907735aa2c3e340e3');

const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const loadBoard = name => import(pathToFileURL(resolve(board, 'src', name)));
const {I8086Machine} = await loadBoard('i8086-machine.js');
const {createDos8086, DOSBOX8086_XT} = await loadBoard('i8086-dos.js');
assert.equal(manifest.program.variant, '8086');

function run(files, executable, args, maxSteps = 20_000_000) {
    let output = '';
    const machine = new I8086Machine({...DOSBOX8086_XT, variant: manifest.program.variant});
    const dos = createDos8086(machine, {files, blockOnKey: true, onChar: char => { output += char; }}).install();
    dos.loadExe(files.get(executable), {args});
    return {...dos.run(maxSteps), output};
}

const sample = fromProject('samples/demo.c').toString('utf8');
assert.match(sample, /value = 6 \* 7;/);
const diskWith = source => new Map([...tools, ['PROG.C', Buffer.from(source.replace(/\r?\n/g, '\r\n'))]]);

const stages = [
    {exe: compiler.file, args: 'PROG -w', artifact: 'PROG.ASM'},
    {exe: 'ASM.EXE', args: 'PROG', artifact: 'PROG.OBJ'},
    {exe: 'YLINK.EXE', args: 'PROG.OBJ CLIB.LIB -e=PROG.EXE', artifact: 'PROG.EXE', max: 60_000_000}
];
function build(files, steps) {
    for (const {exe, args, artifact, max} of steps) {
        assert.equal(files.has(artifact), false);
        const result = run(files, exe, args, max);
        assert.equal(result.terminated, true, `${exe} did not finish: ${result.output}`);
        assert.equal(result.exitCode, 0, `${exe}: ${result.output}`);
        assert.doesNotMatch(result.output, /\berror:/i);
        assert.ok(files.get(artifact)?.length, `${exe} did not write ${artifact}`);
        console.log(`${exe} wrote ${artifact} in ${result.steps} instructions.`);
    }
}

function compileAndRun(source, expected) {
    const files = diskWith(source);
    build(files, stages);
    const exe = files.get('PROG.EXE');
    assert.equal(Buffer.from(exe).subarray(0, 2).toString('ascii'), 'MZ');
    const result = run(files, 'PROG.EXE', '');
    assert.equal(result.terminated, true);
    assert.equal(result.exitCode, 0);
    assert.equal(result.output.trim(), `SMALL-C RESULT ${expected}`);
    console.log(result.output.trim());
    return sha256(exe);
}

const baseline = compileAndRun(sample, 42);
const edited = compileAndRun(sample.replace('6 * 7', '9 * 6'), 54);
assert.notEqual(edited, baseline, 'the source change must produce a different executable');

const malformed = diskWith(sample.replace('6 * 7', ''));
const diagnostic = run(malformed, compiler.file, 'PROG -w');
assert.equal(diagnostic.terminated, true, diagnostic.output);
assert.match(diagnostic.output, /error:/i);
assert.equal(malformed.has('PROG.EXE'), false);
console.log('Malformed source produced a compiler error.');

const unresolved = diskWith(sample.replace('6 * 7', 'unknown_name'));
build(unresolved, stages.slice(0, 2));
const linker = stages[2];
const linkError = run(unresolved, linker.exe, linker.args, linker.max);
assert.equal(linkError.terminated, true, linkError.output);
assert.equal(linkError.exitCode, 1, linkError.output);
assert.match(linkError.output, /error:.*_UNKNOWN_NAME/i);
assert.equal(unresolved.has('PROG.EXE'), false);
console.log('An unresolved symbol failed at the linker without leaving an executable.');
