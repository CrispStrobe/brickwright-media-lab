#!/usr/bin/env node
/**
 * brickwright-media-lab CI verifier.
 *
 * Boots every project that CAN be booted deterministically on a pinned
 * bw-board checkout and checks its manifest's expect[] against the real
 * console transcript. Everything else is SKIPPED loudly, by name, with the
 * reason derived from the manifest — never silently dropped.
 *
 * Dispatch per project (projects/<relative-name>/brickwright-media.json):
 *   1. proof.mjs or proof-assets.mjs -> run the project proof; PASS on exit 0.
 *                                      Integrity-only checks say so in the result.
 *   2. program.tool === 'run-dos'   -> run each unit (programs[] if present, else
 *                                      the top level) through bw-board's
 *                                      scripts/run-dos.mjs and check its outcome and expect[].
 *   3. otherwise                    -> SKIP with a derived reason (no manifest,
 *                                      artifact not committed, or a machine/OS
 *                                      image this harness does not boot).
 *
 * A project whose slot file is absent (fetched/built by fetch.sh, not checked
 * in) skips as "artifact not committed" — UNLESS run with --fetch (or
 * MEDIA_LAB_FETCH=1), which runs its fetch.sh first (each fetch.sh verifies its
 * download against a pinned sha256, so the sha IS the pin). This keeps the repo
 * from re-hosting prebuilt upstream binaries while still exercising them in CI.
 * A fetch that fails or verifies wrong is a FAIL, not a skip.
 * A proof can also declare local build inputs in proofInputs, separate from media slots.
 *
 * Requires a bw-board checkout. Point BW_BOARD_DIR at it (defaults to a sibling
 * ../bw-board). Usage: BW_BOARD_DIR=/path/to/bw-board node scripts/ci-verify.mjs [--fetch] [--project NAME]... [--json]
 */
import { readFileSync, existsSync, readdirSync, appendFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..');
const PROJECTS = join(ROOT, 'projects');
const BW_BOARD = resolve(process.env.BW_BOARD_DIR || join(ROOT, '..', 'bw-board'));
const RUN_DOS = join(BW_BOARD, 'scripts', 'run-dos.mjs');
const options = {fetch: {type: 'boolean'}, project: {type: 'string', multiple: true}, json: {type: 'boolean'}};
let args;
try {
    args = parseArgs({options}).values;
} catch (error) {
    console.error(error.message);
    process.exit(2);
}
const FETCH = args.fetch || process.env.MEDIA_LAB_FETCH === '1';

if (!existsSync(BW_BOARD)) {
    console.error(`bw-board checkout not found at ${BW_BOARD} — set BW_BOARD_DIR`);
    process.exit(2);
}

const log = args.json ? console.error : console.log;
const rows = [];
function record(name, status, detail, check) {
    rows.push({name, status, ...(check ? {check} : {}), detail});
    log(`${status.toUpperCase()}  ${name}  — ${detail}`);
}
const pass = (name, detail, check) => record(name, 'pass', detail, check);
const fail = (name, detail) => record(name, 'fail', detail);
const skip = (name, detail) => record(name, 'skip', detail);

// Check that every needle appears in the transcript; return the first miss or null.
const firstMiss = (text, needles) => needles.find((w) => !text.includes(w)) ?? null;

// An explicit local file wins when the descriptor also names its publisher URL.
const projectBase = new URL('https://media-lab.invalid/project/');
function slotFile(slot) {
    if (typeof slot === 'string') return slot;
    if (slot?.file) return slot.file;
    if (typeof slot?.url !== 'string' || !slot.url) return undefined;
    const url = new URL(slot.url, projectBase);
    if (url.origin !== projectBase.origin) return undefined;
    const relative = decodeURIComponent(url.pathname.slice(projectBase.pathname.length));
    if (!url.pathname.startsWith(projectBase.pathname) ||
        relative.includes('\\') || relative.split('/').some(part => !part || part === '.' || part === '..')) {
        throw new Error(`Invalid project-relative slot URL: ${slot.url}`);
    }
    return relative;
}

function slotFiles(manifest) {
    const names = [];
    const add = (slots) => { for (const v of Object.values(slots || {})) names.push(slotFile(v)); };
    add(manifest.slots);
    for (const p of manifest.programs || []) add(p.slots);
    return names.filter(Boolean);
}

// Run a project's fetch.sh (each verifies its downloads against pinned sha256s).
function runFetch(name, dir, what) {
    log(`      fetching ${name}/${what} via fetch.sh (sha-verified) ...`);
    const f = spawnSync('bash', ['fetch.sh'], { cwd: dir, encoding: 'utf8', timeout: 600_000 });
    if (f.status !== 0) log((f.stderr || '').slice(-300));
    return f.status;
}

function runProof(name, dir, file, scope) {
    const r = spawnSync(process.execPath, [join(dir, file)], {
        cwd: dir, encoding: 'utf8', timeout: 300_000,
        env: { ...process.env, BW_BOARD_DIR: BW_BOARD },
        maxBuffer: 64 * 1024 * 1024,
    });
    if (r.status === 0) {
        const archive = scope === 'archive-integrity';
        pass(name, archive ? `archive integrity (${file})` : file, archive ? 'archive-integrity' : 'proof');
    } else if (r.status === 2) {  // the proof's own SKIP convention (e.g. unvendored media absent)
        const line = (r.stdout || '').split('\n').find((l) => l.startsWith('SKIP')) || `${file} skipped`;
        skip(name, line.replace(/^SKIP:?\s*/, ''));
    } else fail(name, `${file} exited ${r.status}\n${(r.stdout || '').split('\n').slice(-6).join('\n')}\n${(r.stderr || '').slice(-400)}`);
}

function runDos(name, dir, manifest) {
    const units = (manifest.programs && manifest.programs.length) ? manifest.programs : [manifest];
    let unitIdx = 0;
    for (const unit of units) {
        unitIdx++;
        const slots = unit.slots || manifest.slots || {};
        const program = unit.program || manifest.program || {};
        const mount = unit.mount || manifest.mount || {};
        const expect = unit.expect || manifest.expect || [];
        const outcome = program.outcome ?? 'exit';
        // run-dos exits with 2 when the instruction budget runs out. An
        // interactive proof must also observe the expected returned prompt.
        if (!['exit', 'prompt'].includes(outcome) || !Array.isArray(expect) || !expect.length ||
            expect.some(text => typeof text !== 'string' || !text.trim())) {
            fail(name, `unit ${unitIdx}: requires a supported outcome and nonempty transcript checks`);
            return;
        }
        let artifact;
        try { artifact = slotFile(slots.exe || slots.com); }
        catch (error) { fail(name, `unit ${unitIdx}: ${error.message}`); return; }
        if (!artifact) { fail(name, `unit ${unitIdx}: no exe/com slot`); return; }
        const artifactPath = join(dir, artifact);
        if (!existsSync(artifactPath)) {
            if (FETCH && existsSync(join(dir, 'fetch.sh'))) {
                const st = runFetch(name, dir, artifact);
                if (st !== 0 || !existsSync(artifactPath)) {
                    fail(name, `fetch.sh failed (status ${st}) — ${artifact} still absent`);
                    return;
                }
            } else {
                skip(name, `artifact ${artifact} not committed (run fetch.sh${FETCH ? '' : '; CI runs with --fetch'})`);
                return;
            }
        }

        const args = [RUN_DOS, artifactPath, '--preset', program.preset || 'xt'];
        if (program.variant) args.push('--variant', program.variant);
        if (program.keys) args.push('--keys', program.keys);
        args.push('--max', String(program.max || 20_000_000));
        for (const [guest, hostRel] of Object.entries(mount)) {
            args.push('--file', `${guest}=${join(dir, hostRel)}`);
        }
        args.push('--screen');

        const r = spawnSync(process.execPath, args, {
            cwd: dir, encoding: 'utf8', timeout: 300_000, maxBuffer: 64 * 1024 * 1024,
        });
        const expectedStatus = outcome === 'prompt' ? 2 : 0;
        if (r.error || r.signal || r.status !== expectedStatus) {
            const reason = r.error?.message || r.signal || `status ${r.status} (expected ${expectedStatus})`;
            fail(name, `unit ${unitIdx} (${artifact}): ${reason}\n${(r.stderr || '').split('\n').slice(-8).join('\n')}`);
            return;
        }
        if (outcome === 'prompt' && !/^\[run-dos\].+: DID NOT TERMINATE in \d+ instructions/m.test(r.stderr || '')) {
            fail(name, `unit ${unitIdx} (${artifact}): expected the guest to stay at its prompt`);
            return;
        }
        const text = r.stdout || '';
        const miss = firstMiss(text, expect);
        if (miss !== null) {
            fail(name, `unit ${unitIdx} (${artifact}): missing ${JSON.stringify(miss)}\n${text.split('\n').slice(-8).join('\n')}`);
            return;
        }
    }
    pass(name, `run-dos (${units.length} unit${units.length === 1 ? '' : 's'})`, 'run-dos');
}

function findProjects(dir, prefix = '') {
    const found = [];
    for (const entry of readdirSync(dir, {withFileTypes: true})) {
        if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
        const name = prefix ? `${prefix}/${entry.name}` : entry.name;
        const child = join(dir, entry.name);
        if (!prefix || ['brickwright-media.json', 'proof.mjs', 'proof-assets.mjs'].some(file => existsSync(join(child, file)))) {
            found.push(name);
        }
        found.push(...findProjects(child, name));
    }
    return found;
}

const availableProjects = findProjects(PROJECTS).sort();
const requestedProjects = new Set(args.project);
const unknownProjects = [...requestedProjects].filter(name => !availableProjects.includes(name));
if (unknownProjects.length) {
    console.error(`Unknown media project: ${unknownProjects.join(', ')}`);
    process.exit(2);
}
const projectDirs = requestedProjects.size > 0 ?
    availableProjects.filter(name => requestedProjects.has(name)) : availableProjects;

for (const name of projectDirs) {
    const dir = join(PROJECTS, name);
    const manifestPath = join(dir, 'brickwright-media.json');
    const proof = ['proof.mjs', 'proof-assets.mjs'].find(file => existsSync(join(dir, file)));

    let manifest = null;
    if (existsSync(manifestPath)) {
        try { manifest = JSON.parse(readFileSync(manifestPath, 'utf8')); }
        catch (e) { fail(name, `unreadable manifest: ${e.message}`); continue; }
    }

    if (proof) {
        // Make sure the proof’s slot artifacts are present before running it
        // (fetch with --fetch, else skip without running — so a proof whose media
        // is fetched/unvendored does not silently exit-0 as a pass).
        if (manifest) {
            const {proofInputs = []} = manifest;
            if (!Array.isArray(proofInputs) || proofInputs.some(file =>
                typeof file !== 'string' || !file.trim() || file.includes('/') || file.includes('\\') || file === '.' || file === '..')) {
                fail(name, 'proofInputs must contain project-local filenames');
                continue;
            }
            let inputs;
            try { inputs = new Set([...slotFiles(manifest), ...proofInputs]); }
            catch (error) { fail(name, error.message); continue; }
            const missing = [...inputs].filter(file => !existsSync(join(dir, file)));
            if (missing.length) {
                if (FETCH && existsSync(join(dir, 'fetch.sh'))) {
                    const st = runFetch(name, dir, missing.join(', '));
                    const still = missing.filter((f) => !existsSync(join(dir, f)));
                    if (st !== 0 || still.length) { fail(name, `fetch.sh failed (status ${st}) — still missing ${still.join(', ')}`); continue; }
                } else {
                    skip(name, `artifact(s) ${missing.join(', ')} not committed (proof needs them; CI runs with --fetch)`);
                    continue;
                }
            }
        }
        runProof(name, dir, proof, proof === 'proof-assets.mjs' ? 'archive-integrity' : manifest?.proofScope);
        continue;
    }

    if (!manifest) { skip(name, 'no brickwright-media.json'); continue; }

    if (manifest.proofScope === 'unqualified') {
        skip(name, manifest.notes || 'runtime path awaits qualification');
        continue;
    }

    const tool = manifest.program?.tool;
    if (tool === 'run-dos') { runDos(name, dir, manifest); continue; }

    skip(name, `no proof.mjs and program.tool is not 'run-dos' (machine '${manifest.machine || '?'}' — needs media/OS image or an interactive boot this harness does not drive)`);
}

const counts = {pass: 0, fail: 0, skip: 0};
for (const row of rows) counts[row.status]++;
const total = rows.length;
log(`\n=== media-lab verify: ${counts.pass} pass, ${counts.fail} fail, ${counts.skip} skip (of ${total}) ===`);

// A capability table in the GitHub Actions run summary (set automatically in CI
// via $GITHUB_STEP_SUMMARY). Harmless locally — the env var is simply unset.
if (process.env.GITHUB_STEP_SUMMARY) {
    const icon = (s) => (s === 'pass' ? '✅' : s === 'fail' ? '❌' : '⤳');
    const md = [
        `## media-lab capability verify`,
        '',
        `**${counts.pass} pass · ${counts.fail} fail · ${counts.skip} skip** (of ${total} projects)`,
        '',
        '| Project | Status | Detail |',
        '|---|---|---|',
        ...rows.slice().sort((a, b) => a.name.localeCompare(b.name)).map((r) =>
            `| \`${r.name}\` | ${icon(r.status)} ${r.status} | ${String(r.detail).split('\n')[0].replace(/\|/g, '\\|')} |`),
        '',
    ].join('\n');
    try { appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n'); } catch { /* summary is best-effort */ }
}

if (args.json) console.log(JSON.stringify({total, ...counts, projects: rows}, null, 2));
if (counts.fail) {
    log('FAILED: ' + rows.filter(row => row.status === 'fail').map(row => row.name).join(', '));
    process.exitCode = 1;
} else {
    log('OK — all executed checks passed; skipped projects are listed above.');
}
