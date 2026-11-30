import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const board = resolve(process.env.BW_BOARD_DIR || fileURLToPath(new URL('../../../bw-board', import.meta.url)));
const load = path => import(pathToFileURL(resolve(board, path)));
const asset = path => readFileSync(new URL(path, import.meta.url));
const json = path => JSON.parse(asset(path));
const artifacts = json('artifacts.json');
const {InteractiveConsole} = await load('src/interactive-console.js');
const {readFile} = await load('src/dos-fat-inject.js');
const {createDebugTarget} = await load('src/debug-target-factory.js');
const {applyMedia} = await load('src/machine-media.js');
const {PCXT8086} = await load('src/i8086-machine.js');
const {buildBios} = await load('scripts/build-bios.mjs');

function bootFloppy(manifest) {
    const {url, sha256, geometry} = manifest.slots.floppy;
    const disk = asset(url);
    const digest = createHash('sha256').update(disk).digest('hex');
    assert.equal(disk.length, geometry.cylinders * geometry.heads * geometry.sectors * geometry.bytesPerSector);
    assert.deepEqual({bytes: disk.length, sha256: digest}, artifacts[url], url);
    assert.equal(digest, sha256, manifest.title);
    return Uint8Array.from(disk);
}

async function start(manifest, floppy) {
    const isAt = manifest.machine === 'i80386';
    const opts = isAt ? {profile: manifest.machineConfig} : {config: PCXT8086, rom: buildBios().bytes};
    const {adapter, target} = await createDebugTarget(manifest.machine, opts);
    const {machine} = adapter;
    let capture;
    if (isAt) {
        const bios = readFileSync(resolve(board, 'roms/free-at-bios/BIOS-bochs-legacy'));
        const vga = readFileSync(resolve(board, 'roms/free-at-bios/vgabios-lgpl.bin'));
        const result = applyMedia({kind: manifest.machine, adapter, machine}, {bios, floppy, 'vga-rom': vga});
        assert.deepEqual(result.errors, []);
        assert.deepEqual(result.applied.sort(), ['bios', 'floppy', 'vga-rom']);
        // The lab-wide CI pin predates the AT adapter's floppy export API.
        capture = () => adapter.captureFloppy?.() ?? machine.chips.fdc1.drives[0].image.slice();
    } else {
        machine.chips.fdc1.insert(0, floppy, manifest.slots.floppy.geometry);
        capture = () => floppy.slice();
    }
    machine.reset();
    const console = new InteractiveConsole(isAt ? {
        step: () => machine.step(),
        keyIn: key => machine.keyIn(key),
        mem: {subarray: (start, end) => Uint8Array.from({length: end - start},
            (_, offset) => machine._read386(start + offset))}
    } : machine, {perKeySteps: 15000});
    const rows = () => console.screen().match(/.{80}/g).map(row => row.trim()).filter(Boolean);
    const prompt = /^A:\\?>$/i;
    function waitFor(accept, context) {
        for (let tries = 0; tries < 250; tries++) {
            if (accept(rows())) return;
            console.spin(100_000);
        }
        assert.fail(`${manifest.title}: ${context}\n${rows().join('\n')}`);
    }
    waitFor(lines => prompt.test(lines.at(-1)), 'cold boot prompt');
    assert.ok(target.video()?.width > 0, 'video frame available at the prompt');
    return {capture, destroy: () => target.destroy?.(), command(line, match) {
        assert.deepEqual(console.type(line + '\n'), [], line);
        waitFor(lines => {
            const index = lines.findLastIndex(row => row.toUpperCase().endsWith('>' + line.toUpperCase()));
            return index !== -1 && prompt.test(lines.at(-1)) && lines.slice(index + 1).some(match);
        }, line);
    }};
}

for (const name of ['brickwright-media.json', 'brickwright-at.json']) {
    const manifest = json(name);
    const media = bootFloppy(manifest);
    const filename = 'BWPROBE.TXT';
    const text = 'BRICKWRIGHT-FREEDOS';
    assert.equal(readFile(media, filename), null, 'pristine floppy');
    const running = await start(manifest, media);
    let saved;
    try {
        running.command('ver', row => /FreeCom/i.test(row));
        running.command('dir', row => /^KERNEL\s+SYS\b/i.test(row));
        running.command(`echo ${text}>${filename}`, row => /^A:/i.test(row));
        running.command(`type ${filename}`, row => row === text);
        saved = running.capture();
        assert.equal(Buffer.from(readFile(saved, filename)).toString('ascii'), text + '\r\n');
    } finally {
        running.destroy();
    }
    const reopened = await start(manifest, saved);
    try {
        reopened.command(`type ${filename}`, row => row === text);
    } finally {
        reopened.destroy();
    }
    console.log(`${manifest.title}: prompt, VGA/CGA, keyboard, disk write and fresh-boot readback passed.`);
}
