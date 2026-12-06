// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const readJson = url => JSON.parse(readFileSync(url));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const dosText = text => Buffer.from(text.replace(/\r?\n/g, '\r\n'), 'ascii');

export async function verifyInterpreter(project, expectedRows, expectedPortWrites = []) {
    const asset = name => readFileSync(new URL(name, project));
    const manifest = readJson(new URL('brickwright-media.json', project));
    assert.equal(manifest.program.variant, '80186');
    assert.equal(manifest.programs.length, expectedRows.length);

    const exe = manifest.slots.exe;
    const binary = asset(exe);
    assert.equal(digest(binary), manifest.toolchain.binarySha256, exe);
    const [[sourceName]] = Object.entries(manifest.mount);
    const cases = manifest.programs.map(({mount, program}, index) => {
        assert.deepEqual(Object.keys(mount), [sourceName]);
        return {
            name: `CASE${index + 1}.${sourceName.split('.')[1]}`,
            source: asset(mount[sourceName]),
            maxSteps: program?.max ?? manifest.program.max
        };
    });

    const board = process.env.BW_BOARD_DIR;
    assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
    const load = name => import(pathToFileURL(resolve(board, name)));
    const {buildBios} = await load('scripts/build-bios.mjs');
    const {I8086Machine, PCXT8086} = await load('src/i8086-machine.js');
    const {InteractiveConsole} = await load('src/interactive-console.js');
    const {injectFile, readFile} = await load('src/dos-fat-inject.js');

    const boot = readJson(new URL('brickwright-media.json', import.meta.url)).slots.floppy;
    const pristine = readFileSync(new URL(boot.url, import.meta.url));
    assert.equal(digest(pristine), boot.sha256, boot.url);
    const batch = dosText([
        '@echo off',
        `copy %1 ${sourceName} >nul`,
        'if errorlevel 1 goto failed',
        'echo PROGRAM-OUTPUT',
        exe,
        'if errorlevel 1 goto failed',
        'echo.',
        'echo PROGRAM-DONE',
        'goto end',
        ':failed',
        'echo PROGRAM-FAILED',
        ':end',
        ''
    ].join('\n'));
    let disk = Uint8Array.from(pristine);
    for (const [name, bytes] of [[exe, binary], ['CHECK.BAT', batch], ...cases.map(({name, source}) => [name, source])]) {
        disk = injectFile(disk, name, bytes);
    }

    const portWrites = [];
    const machine = new I8086Machine({...PCXT8086, variant: manifest.program.variant}, {
        onPortAccess({dir, port, value}) {
            if (dir === 'out' && port >= 0x378 && port <= 0x37f) portWrites.push([port, value]);
        }
    });
    machine.loadRom(buildBios().bytes);
    machine.chips.fdc1.insert(0, disk, boot.geometry);
    machine.reset();

    const terminal = new InteractiveConsole(machine, {perKeySteps: 15_000});
    const rows = () => terminal.screen().match(/.{80}/g).map(row => row.trim()).filter(Boolean);
    const atPrompt = lines => /^A:\\>$/i.test(lines.at(-1));
    function waitFor(accept, context, maxSteps = 20_000_000) {
        for (let steps = 0; steps < maxSteps; steps += 100_000) {
            const lines = rows();
            if (atPrompt(lines) && accept(lines)) return lines;
            terminal.spin(100_000);
        }
        assert.fail(`${context}:\n${rows().join('\n')}`);
    }
    function send(line) {
        assert.deepEqual(terminal.type(`${line}\n`), []);
    }

    waitFor(() => true, 'FreeDOS XT boot');
    assert.equal(readFile(disk, sourceName), null, 'the worksheet is initially absent');
    send(exe.toLowerCase());
    waitFor(lines => lines.some(row => row.endsWith(`cannot open ${sourceName}`)),
        'missing worksheet diagnostic', manifest.program.max);
    console.log(`${exe} reported the absent ${sourceName} and returned to FreeCOM.`);

    for (const [index, {name, source, maxSteps}] of cases.entries()) {
        send('cls');
        waitFor(lines => lines.length === 1, 'clear the previous guest output');
        send(`check ${name.toLowerCase()}`);
        const lines = waitFor(output => output.includes('PROGRAM-DONE') || output.includes('PROGRAM-FAILED'),
            name, maxSteps);
        const first = lines.indexOf('PROGRAM-OUTPUT');
        const last = lines.indexOf('PROGRAM-DONE');
        assert.ok(first >= 0 && last > first, lines.join('\n'));
        assert.deepEqual(lines.slice(first + 1, last).map(row => row.replace(/ +/g, ' ')), expectedRows[index], name);
        assert.deepEqual(Buffer.from(readFile(disk, sourceName)), source, 'DOS copied the selected source byte for byte');
    }
    assert.deepEqual(portWrites, expectedPortWrites);
    console.log(`${exe} executed ${cases.length} worksheet(s) on FreeDOS XT with an 80186 CPU and recovered from an absent worksheet.`);
}
