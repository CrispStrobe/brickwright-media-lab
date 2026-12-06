// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath, pathToFileURL} from 'node:url';

const media = name => new URL(`../dos-guest-media/${name}`, import.meta.url);
const artifacts = JSON.parse(readFileSync(media('artifacts.json')));
const manifest = JSON.parse(readFileSync(media('brickwright-at.json')));
function verified(name) {
    const bytes = readFileSync(media(name));
    assert.deepEqual({bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex')},
        artifacts[name], name);
    return bytes;
}
function member(archive, name) {
    return execFileSync('unzip', ['-p', fileURLToPath(media(archive)), name], {maxBuffer: 2 * 1024 * 1024});
}
const {url, sha256} = manifest.slots.floppy;
const boot = verified(url);
assert.equal(artifacts[url].sha256, sha256);
const sqlite = 'sqlite-dos.zip';
const extender = 'cwsdpmi.zip';
const x87 = 'emu387.zip';
for (const archive of [sqlite, extender, x87]) verified(archive);

const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const load = name => import(pathToFileURL(resolve(board, name)));
const {createI80386Adapter} = await load('src/i80386-adapter.js');
const {buildFat16} = await load('src/experimental/i80386-fat16.js');
const {applyMedia} = await load('src/machine-media.js');
const {injectFile, readFile} = await load('src/dos-fat-inject.js');
const {InteractiveConsole} = await load('src/interactive-console.js');

const source = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const total = db => db.prepare("SELECT sum(value) AS total FROM bw_readings WHERE sensor='light'").get().total;
const dosText = text => Buffer.from(text.replace(/\r?\n/g, '\r\n'), 'ascii');
const geometry = {cylinders: 306, heads: 4, sectors: 17};
const files = [
    ['SQLITE3.EXE', member(sqlite, 'DEVEL/SQLITE/SQLITE3.EXE')],
    ['LICENSE.MD', member(sqlite, 'DEVEL/SQLITE/LICENSE.md')],
    ['NOTES.TXT', member(sqlite, 'DEVEL/SQLITE/notes.txt')],
    ['CWSDPMI.EXE', member(extender, 'BIN/CWSDPR0.EXE')],
    ['COPYING.CWS', member(extender, 'DOC/CWSDPMI/COPYING.CWS')],
    ['EMU387.DXE', member(x87, 'bin/emu387.dxe')],
    ['COPYING.DJ', member(x87, 'copying.dj')],
    ['COPYING', member(x87, 'copying')]
].map(([shortName, bytes]) => {
    const [name, ext = ''] = shortName.split('.');
    return {name: name.padEnd(8) + ext.padEnd(3), bytes};
});
const {image: hdd} = buildFat16({geometry, volLabel: 'SQLITE LAB', files});

function runGuest(input) {
    let floppy = Uint8Array.from(boot);
    for (const [name, bytes] of [
        ['LAB.DB', input],
        ['TRIAL.SQL', dosText(source('rollback.sql'))],
        ['COMMIT.SQL', dosText(source('commit.sql'))],
        ['LAB.SQL', dosText('.bail on\nPRAGMA journal_mode=MEMORY;\n')],
        ['RUNSQL.BAT', dosText([
            '@ECHO OFF', 'C:', 'SET LFN=N', 'SET 387=N', 'SET EMU387=C:\\EMU387.DXE', 'CWSDPMI -p -s-',
            'A:', 'C:\\SQLITE3 -init LAB.SQL LAB.DB', ''
        ].join('\n'))]
    ]) floppy = injectFile(floppy, name, bytes);

    const adapter = createI80386Adapter({profile: manifest.machineConfig});
    const {machine} = adapter;
    const bios = readFileSync(resolve(board, 'roms/free-at-bios/BIOS-bochs-legacy'));
    const vga = readFileSync(resolve(board, 'roms/free-at-bios/vgabios-lgpl.bin'));
    const {applied, errors} = applyMedia({kind: manifest.machine, adapter, machine},
        {bios, floppy, hdd, 'vga-rom': vga});
    assert.deepEqual(errors, []);
    assert.deepEqual(applied.toSorted(), ['bios', 'floppy', 'hdd', 'vga-rom']);
    machine.reset();

    const terminal = new InteractiveConsole({
        step: () => machine.step(),
        keyIn: code => adapter.keyIn(code),
        mem: {subarray: (start, end) => Uint8Array.from({length: end - start},
            (_, i) => machine._read386(start + i))}
    }, {perKeySteps: 20_000});
    const screen = () => terminal.screen().match(/.{80}/g).map(row => row.trimEnd()).join('\n').trimEnd();
    const dosPrompt = /(?:^|\n)A:\\>$/i;
    const sqlitePrompt = /(?:^|\n)sqlite>$/;
    function waitFor(accept, label, attempts = 50) {
        for (let i = 0; i < attempts; i++) {
            const output = screen();
            if (accept(output)) return output;
            adapter.advanceNs(100_000_000);
        }
        assert.fail(`${label}:\n${screen()}`);
    }
    function send(line) {
        assert.deepEqual(terminal.type(`${line}\n`), []);
    }
    waitFor(output => dosPrompt.test(output), 'FreeDOS command prompt', 450);
    send('runsql');
    waitFor(output => sqlitePrompt.test(output) && /^memory$/m.test(output), 'SQLite rollback journal', 1_200);

    send('.read TRIAL.SQL');
    waitFor(output => sqlitePrompt.test(output) && /^trial\|61$/m.test(output) &&
        /^after rollback\|54$/m.test(output), 'transaction rollback', 450);
    console.log('FreeDOS SQLite rolled the trial total of 61 back to 54.');

    send('.read COMMIT.SQL');
    waitFor(output => sqlitePrompt.test(output) && /^after commit\|61$/m.test(output), 'transaction commit', 450);
    send('.quit');
    waitFor(output => dosPrompt.test(output), 'SQLite closed the database', 450);
    const exported = adapter.captureFloppy();
    assert.deepEqual(Buffer.from(readFile(floppy, 'LAB.DB')), input, 'running the guest preserves the input image');
    assert.deepEqual(Buffer.from(readFile(exported, 'TRIAL.SQL')), dosText(source('rollback.sql')));
    assert.deepEqual(Buffer.from(readFile(exported, 'COMMIT.SQL')), dosText(source('commit.sql')));
    return Buffer.from(readFile(exported, 'LAB.DB'));
}

const workspace = mkdtempSync(join(tmpdir(), 'bw-sqlite-dos-'));
try {
    const inputPath = join(workspace, 'input.db');
    const seed = new DatabaseSync(inputPath);
    try {
        seed.exec(source('seed.sql'));
        assert.equal(total(seed), 54);
    } finally {
        seed.close();
    }

    const input = readFileSync(inputPath);
    const output = runGuest(input);
    assert.deepEqual([...output.subarray(18, 20)], [1, 1], 'uses the rollback database format');
    const outputPath = join(workspace, 'exported.db');
    writeFileSync(outputPath, output);
    const reopened = new DatabaseSync(outputPath, {readOnly: true});
    try {
        assert.equal(reopened.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
        assert.equal(total(reopened), 61);
        assert.equal(reopened.prepare('SELECT value FROM bw_readings WHERE id=2').get().value, 37);
        assert.ok(reopened.prepare('PRAGMA index_list(bw_readings)').all()
            .some(row => row.name === 'bw_readings_sensor'));
    } finally {
        reopened.close();
    }
    console.log('Host SQLite reopened the committed DOS database with total 61 and integrity ok.');
} finally {
    rmSync(workspace, {recursive: true, force: true});
}
