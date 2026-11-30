import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const asset = path => readFileSync(new URL(path, import.meta.url));
const json = path => JSON.parse(asset(path));
const manifest = json('brickwright-at.json');
const original = json('brickwright-media.json');
const {url, sha256, geometry} = manifest.slots.floppy;
assert.deepEqual({url, sha256}, original.slots.floppy);
assert.deepEqual(geometry, original.floppy.geometry);

function verify(bytes, digest, name) {
    assert.equal(createHash('sha256').update(bytes).digest('hex'), digest, name);
    return Uint8Array.from(bytes);
}

const floppy = verify(asset(url), sha256, 'MINIX publisher floppy');
assert.equal(floppy.length, geometry.cylinders * geometry.heads * geometry.sectors * geometry.bytesPerSector);
const board = resolve(process.env.BW_BOARD_DIR || fileURLToPath(new URL('../../../bw-board', import.meta.url)));
const load = path => import(pathToFileURL(resolve(board, path)));
const {createDebugTarget} = await load('src/debug-target-factory.js');
const {applyMedia} = await load('src/machine-media.js');
const {InteractiveConsole} = await load('src/interactive-console.js');
const bios = verify(readFileSync(resolve(board, original.firmware.bios.path)),
    '6481181809b58a9f805346a7ecf9bebdaf5b322c32825fb49ee89da51552c4ac', 'Bochs BIOS');
const vga = verify(readFileSync(resolve(board, original.firmware.vgaBios.path)),
    '76af53f14955df3edd6365daa64393e91fafe55241c2c00384ff05b740431da1', 'VGABios');

const {adapter, target} = await createDebugTarget(manifest.machine, {profile: manifest.machineConfig});
try {
    const {machine} = adapter;
    const loaded = applyMedia({kind: manifest.machine, adapter, machine}, {bios, floppy, 'vga-rom': vga});
    assert.deepEqual(loaded.errors, []);
    assert.deepEqual(loaded.applied.sort(), ['bios', 'floppy', 'vga-rom']);
    machine.reset();

    const io = new InteractiveConsole({
        step: () => machine.step(),
        keyIn: code => target.keyIn(code),
        mem: {subarray: (start, end) => target.readMem('mem', start, end - start)}
    }, {perKeySteps: 15000});
    const rows = () => io.screen().match(/.{80}/g).map(row => row.trim()).filter(Boolean);
    function waitFor(match, label, batches = 900) {
        for (let batch = 0; batch < batches; batch++) {
            if (match(rows())) return;
            io.spin(100_000);
        }
        assert.fail(`Missing ${label}\n${rows().join('\n')}`);
    }

    waitFor(lines => lines.some(line => line.includes('Minix boot monitor')), 'boot monitor');
    assert.deepEqual(io.type('='), []);
    waitFor(lines => lines.at(-1)?.endsWith('login:'), 'login prompt');
    assert.ok(rows().some(line => line.includes('Executing in 16-bit protected mode')));
    assert.deepEqual(io.type('root\n'), []);
    waitFor(lines => lines.at(-1) === '#', 'root shell');

    assert.deepEqual(io.type('echo minix-shell-works\n'), []);
    waitFor(lines => lines.includes('minix-shell-works') && lines.at(-1) === '#', 'interactive shell response');
    assert.ok(target.video()?.width > 0, 'VGA frame at the shell');
    console.log('MINIX 2.0.4: monitor, protected-mode kernel, root login, keyboard and VGA shell passed.');
} finally {
    target.destroy?.();
}
