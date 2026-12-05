import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';

function fixture(t) {
    const root = mkdtempSync(join(tmpdir(), 'media-verify-test-'));
    t.after(() => rmSync(root, {recursive: true, force: true}));
    const scripts = join(root, 'scripts');
    const board = join(root, 'board', 'scripts');
    mkdirSync(scripts);
    mkdirSync(board, {recursive: true});
    copyFileSync(new URL('ci-verify.mjs', import.meta.url), join(scripts, 'ci-verify.mjs'));
    writeFileSync(join(board, 'run-dos.mjs'), `
import {readFileSync} from 'node:fs';
const response = JSON.parse(readFileSync(process.argv[2], 'utf8'));
if (response.keys && !process.argv.includes(response.keys)) process.exit(65);
console.log(response.stdout || '');
console.error(response.stderr || '');
process.exit(response.status);
`);
    function project(name, response, program = {}) {
        const dir = join(root, 'projects', name);
        mkdirSync(dir, {recursive: true});
        writeFileSync(join(dir, 'brickwright-media.json'), JSON.stringify({
            program: {tool: 'run-dos', ...program},
            slots: {com: 'program.com'},
            expect: ['answer 42']
        }));
        writeFileSync(join(dir, 'program.com'), JSON.stringify(response));
    }
    function run(...projects) {
        return spawnSync(process.execPath, ['scripts/ci-verify.mjs', ...projects.flatMap(name => ['--fetch', '--json'].includes(name) ? [name] : ['--project', name])], {
            cwd: root, encoding: 'utf8',
            env: {...process.env, BW_BOARD_DIR: 'board', GITHUB_STEP_SUMMARY: '', MEDIA_LAB_FETCH: '0'}
        });
    }
    return {project, run, root};
}

test('explicit project selection runs only named projects and rejects a typo', t => {
    const {project, run} = fixture(t);
    project('failing', {status: 1});
    project('working', {status: 0, stdout: 'answer 42'});
    const selected = run('working', 'working');
    assert.equal(selected.status, 0, selected.stdout + selected.stderr);
    assert.match(selected.stdout, /PASS  working/);
    assert.doesNotMatch(selected.stdout, /failing/);
    const typo = run('working', 'missing');
    assert.equal(typo.status, 2);
    assert.match(typo.stderr, /Unknown media project: missing/);
    assert.equal(typo.stdout, '');
});

test('DOS requires the expected process outcome and guest stdout', t => {
    const {project, run} = fixture(t);
    const expected = 'answer 42';
    const prompt = {outcome: 'prompt', keys: '6 7 * .\r'};
    project('nonzero', {status: 2, stdout: expected});
    project('stderr-only', {status: 0, stderr: expected});
    project('guest-exited', {status: 2, stdout: expected, keys: prompt.keys}, prompt);
    project('prompt', {status: 2, stdout: expected, keys: prompt.keys,
        stderr: '[run-dos] example.com (com) on 8086/xt: DID NOT TERMINATE in 123 instructions'}, prompt);
    const result = run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /FAIL  nonzero.*status 2 \(expected 0\)/);
    assert.match(result.stdout, /FAIL  stderr-only.*missing "answer 42"/);
    assert.match(result.stdout, /FAIL  guest-exited.*expected the guest to stay at its prompt/);
    assert.match(result.stdout, /PASS  prompt/);
});

test('declared proof inputs are fetched on demand and a partial fetch fails', t => {
    const {root, run} = fixture(t);
    const dir = join(root, 'projects', 'story');
    mkdirSync(dir, {recursive: true});
    writeFileSync(join(dir, 'brickwright-media.json'), JSON.stringify({
        proofInputs: ['compiler.tar.gz', 'interpreter.tar.gz']
    }));
    writeFileSync(join(dir, 'proof.mjs'), "import {accessSync} from 'node:fs'; accessSync('interpreter.tar.gz');\n");
    writeFileSync(join(dir, 'fetch.sh'), 'touch compiler.tar.gz\n');

    const missing = run('story');
    assert.equal(missing.status, 0, missing.stdout + missing.stderr);
    assert.match(missing.stdout, /SKIP  story.*compiler\.tar\.gz, interpreter\.tar\.gz/);
    const partial = run('--fetch', 'story');
    assert.equal(partial.status, 1, partial.stdout + partial.stderr);
    assert.match(partial.stdout, /FAIL  story.*still missing interpreter\.tar\.gz/);
    writeFileSync(join(dir, 'fetch.sh'), 'touch interpreter.tar.gz\n');
    const complete = run('--fetch', 'story');
    assert.equal(complete.status, 0, complete.stdout + complete.stderr);
    assert.match(complete.stdout, /PASS  story/);
});

test('JSON gives a complete report even when one project fails', t => {
    const {root, project, run} = fixture(t);
    project('dos', {status: 0, stdout: 'answer 42'});
    project('failed', {status: 1});
    mkdirSync(join(root, 'projects', 'skipped'));
    const archive = join(root, 'projects', 'archive');
    mkdirSync(archive);
    writeFileSync(join(archive, 'brickwright-media.json'), '{"proofScope":"archive-integrity"}');
    writeFileSync(join(archive, 'proof.mjs'), 'process.exitCode = 0;\n');

    const result = run('--json');
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /FAIL  failed/);
    const report = JSON.parse(result.stdout);
    assert.deepEqual(report, {
        total: 4, pass: 2, fail: 1, skip: 1,
        projects: [
            {name: 'archive', status: 'pass', check: 'archive-integrity', detail: 'archive integrity (proof.mjs)'},
            {name: 'dos', status: 'pass', check: 'run-dos', detail: 'run-dos (1 unit)'},
            {name: 'failed', status: 'fail', detail: 'unit 1 (program.com): status 1 (expected 0)\n\n'},
            {name: 'skipped', status: 'skip', detail: 'no brickwright-media.json'}
        ]
    });
    const successful = run('--json', 'dos');
    assert.equal(successful.status, 0, successful.stdout + successful.stderr);
    assert.equal(JSON.parse(successful.stdout).pass, 1);
});

test('nested manifests are reported by path and selectable without scanning unrelated folders', t => {
    const {root, project, run} = fixture(t);
    project('benchmarks/active', {status: 0, stdout: 'answer 42'});
    project('benchmarks/candidates/deferred', {status: 1});
    const deferred = join(root, 'projects', 'benchmarks/candidates/deferred', 'brickwright-media.json');
    writeFileSync(deferred, JSON.stringify({
        program: {tool: 'run-dos'},
        proofScope: 'unqualified',
        notes: 'The legacy CPU run still needs qualification.'
    }));
    writeFileSync(join(root, 'projects', 'benchmarks/proof-assets.mjs'), 'process.exitCode = 0;\n');
    mkdirSync(join(root, 'projects', 'benchmarks/active/source'));
    mkdirSync(join(root, 'projects', 'benchmarks/active/.build'));
    writeFileSync(join(root, 'projects', 'benchmarks/active/.build/brickwright-media.json'), '{}');

    const result = run('--json');
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const {projects} = JSON.parse(result.stdout);
    assert.deepEqual(projects.map(({name, status}) => [name, status]), [
        ['benchmarks', 'pass'],
        ['benchmarks/active', 'pass'],
        ['benchmarks/candidates/deferred', 'skip']
    ]);
    assert.equal(projects[0].check, 'archive-integrity');
    assert.equal(projects[2].detail, 'The legacy CPU run still needs qualification.');
    assert.equal(run('--json', 'benchmarks/active').status, 0);
    assert.equal(run('benchmarks/active/source').status, 2);
    assert.equal(run('benchmarks/../benchmarks/active').status, 2);
});
