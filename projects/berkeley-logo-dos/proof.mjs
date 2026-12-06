// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const asset = name => readFileSync(new URL(name, import.meta.url));
const json = name => JSON.parse(asset(name));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const {archive, run} = json('brickwright-media.json');
const publisher = new URL(archive.file, import.meta.url);
const zip = readFileSync(publisher);
assert.equal(zip.length, archive.bytes, 'publisher archive size');
assert.equal(sha256(zip), archive.sha256, 'publisher archive SHA-256');
const member = (file, name) => execFileSync('unzip', ['-p', file, name], {maxBuffer: 2 * 1024 * 1024});
const installer = member(fileURLToPath(publisher), archive.innerMember);
assert.equal(sha256(installer), archive.innerSha256);
const workspace = mkdtempSync(join(tmpdir(), 'bw-logo-package-'));
let program, license, notice;
try {
    const path = join(workspace, 'installer.exe');
    writeFileSync(path, installer);
    program = member(path, archive.exe);
    license = member(path, archive.licenseFile);
    notice = member(path, archive.notice);
    assert.equal(sha256(program), archive.exeSha256);
    assert.equal(sha256(license), archive.licenseSha256);
    assert.equal(sha256(notice), archive.noticeSha256);
} finally {
    rmSync(workspace, {recursive: true, force: true});
}

const shared = '../dos-guest-media/';
const floppy = json(shared + 'brickwright-at.json').slots.floppy;
assert.deepEqual(floppy.geometry, run.floppyGeometry);
const pristine = asset(shared + floppy.url);
assert.equal(sha256(pristine), floppy.sha256);

const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const load = name => import(pathToFileURL(resolve(board, name)));
const {buildBios} = await load('scripts/build-bios.mjs');
const {runI8086FloppyBundle} = await load('src/machine-media-i8086.js');
const {createI8086DebugTarget} = await load('src/i8086-debug.js');
const {InteractiveConsole} = await load('src/interactive-console.js');
const {injectFile, readFile} = await load('src/dos-fat-inject.js');
const romBytes = buildBios().bytes;

const source = Buffer.from([
    'to square :side',
    '  repeat 4 [fd :side rt 90]',
    'end',
    '',
    'cs square 60 ht',
    ''
].join('\r\n'), 'ascii');

function hasSquare(frame, side) {
    if (frame?.width !== 640 || frame.height !== 200) return false;
    const light = (x, y) => frame.rgba[(y * 640 + x) * 4] > 170;
    let left = 407, right = -1, top = 105, bottom = -1;
    for (let y = 30; y < 105; y++) {
        for (let x = 317; x < 407; x++) {
            if (!light(x, y)) continue;
            left = Math.min(left, x); right = Math.max(right, x);
            top = Math.min(top, y); bottom = Math.max(bottom, y);
        }
    }
    if (Math.abs(right - left - side) > 1 || Math.abs(bottom - top - side * 0.7) > 1) return false;
    for (let x = left; x <= right; x++) if (!light(x, top) || !light(x, bottom)) return false;
    for (let y = top; y <= bottom; y++) if (!light(left, y) || !light(right, y)) return false;
    return !light((left + right) >> 1, (top + bottom) >> 1);
}

function boot(disk, file) {
    const mounted = disk.slice();
    const {machine} = runI8086FloppyBundle({
        machine: 'i8086', machineConfig: run.machineConfig,
        slots: {floppy: floppy.url}, floppy: {geometry: floppy.geometry}
    }, {[floppy.url]: mounted}, {romBytes});
    const target = createI8086DebugTarget({machine});
    const terminal = new InteractiveConsole(machine, {perKeySteps: 30_000});
    const dosPrompt = /(?:^|\n)A:\\>$/i;
    const logoPrompt = /(?:^|\n)\?$/;
    const screen = () => terminal.screen().match(/.{80}/g).map(row => row.trimEnd()).join('\n').trimEnd();
    function waitFor(accept, label) {
        for (let tries = 0; tries < 200; tries++) {
            if (accept()) return;
            terminal.spin(100_000);
        }
        const frame = target.video();
        assert.fail(`${label} (video ${frame?.width} × ${frame?.height}):\n${screen()}`);
    }
    function send(line) {
        assert.deepEqual(terminal.type(`${line}\n`), []);
    }
    waitFor(() => dosPrompt.test(screen()), 'FreeDOS XT prompt');
    send(run.startup[0]);
    waitFor(() => dosPrompt.test(screen()), 'CGA environment');
    send(`bl ${file}`);
    return {
        square(side) {
            waitFor(() => hasSquare(target.video(), side), `CGA square with side ${side}`);
        },
        command(line, expected = /./) {
            send(line);
            waitFor(() => target.video()?.mode === 3 && logoPrompt.test(screen()) && expected.test(screen()), line);
        },
        draw(line, side) {
            send(line);
            this.square(side);
        },
        close() {
            send('bye');
            waitFor(() => target.video()?.mode === 3 && /^A:\\>/m.test(screen()), 'returned to FreeDOS');
            send('echo LOGO-EXIT');
            waitFor(() => /^LOGO-EXIT$/m.test(screen()), 'FreeDOS accepted a command after Logo exited');
            target.destroy?.();
            return mounted.slice();
        }
    };
}

let disk = Uint8Array.from(pristine);
for (const [file, bytes] of [['BL.EXE', program], ['GPL', license], ['README', notice], ['SQUARE.LGO', source]]) {
    disk = injectFile(disk, file, bytes);
}
const first = boot(disk, 'SQUARE.LGO');
first.square(60);
first.command('textscreen');
first.command('print sum 40 2', /^42$/m);
first.draw('cs square 80 ht', 80);
first.command('textscreen');
first.command('save "SAVED.LGO');
const exported = first.close();
const saved = readFile(exported, 'SAVED.LGO');
assert.match(Buffer.from(saved).toString('ascii'), /to square :side[\s\S]*repeat 4 \[fd :side rt 90\]/i);
assert.deepEqual(Buffer.from(readFile(exported, 'SQUARE.LGO')), source);
assert.equal(readFile(disk, 'SAVED.LGO'), null);
console.log('Berkeley Logo drew both CGA squares, evaluated the guest command and saved the procedure.');

const reopened = boot(exported, 'SAVED.LGO');
reopened.command('print sum 41 2', /^43$/m);
reopened.draw('cs square 40 ht', 40);
reopened.close();
console.log('A fresh FreeDOS XT boot loaded the saved procedure and drew the 40-unit square.');
