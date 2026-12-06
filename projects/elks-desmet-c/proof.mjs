import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const board = resolve(process.env.BW_BOARD_DIR || join(here, '../../../bw-board'));
const loadBoard = path => import(pathToFileURL(join(board, path)));
const {injectFile, name83, readFile} = await loadBoard('src/dos-fat-inject.js');
const {I8086Machine, PCXT8086} = await loadBoard('src/i8086-machine.js');
const {InteractiveConsole} = await loadBoard('src/interactive-console.js');
const {buildBios} = await loadBoard('scripts/build-bios.mjs');
const {appendBootopts, installFloppyDriveType} = await loadBoard('scripts/run-elks-program.mjs');

function upstreamImage(name, digest) {
    const image = readFileSync(join(here, name));
    assert.equal(createHash('sha256').update(image).digest('hex'), digest, name);
    return image;
}

// Read the four tools from the pinned FAT16 superfloppy. Directories and
// files may span clusters, so follow the allocation table for both.
function fat16Reader(image) {
    const sector = image.readUInt16LE(11);
    const clusterBytes = sector * image[13];
    const fat = sector * image.readUInt16LE(14);
    const root = fat + image[16] * sector * image.readUInt16LE(22);
    const rootBytes = image.readUInt16LE(17) * 32;
    const data = root + Math.ceil(rootBytes / sector) * sector;
    const count = Math.floor((image.length - data) / clusterBytes);
    function chain(cluster) {
        const chunks = [];
        const seen = new Set();
        while (cluster < 0xfff8) {
            assert(cluster >= 2 && cluster < count + 2 && !seen.has(cluster), 'invalid FAT16 chain');
            seen.add(cluster);
            const start = data + (cluster - 2) * clusterBytes;
            chunks.push(image.subarray(start, start + clusterBytes));
            cluster = image.readUInt16LE(fat + 2 * cluster);
        }
        return Buffer.concat(chunks);
    }
    function entry(directory, name) {
        for (let offset = 0; offset < directory.length && directory[offset] !== 0; offset += 32) {
            const slot = directory.subarray(offset, offset + 32);
            if (slot[11] & 0x08 || slot.toString('ascii', 0, 11) !== name83(name)) continue;
            return slot;
        }
        throw new Error(`Missing ${name} in the upstream disk image`);
    }
    let directory = image.subarray(root, root + rootBytes);
    for (const name of ['usr', 'dcc', 'bin']) {
        const slot = entry(directory, name);
        assert(slot[11] & 0x10, `${name} must be a directory`);
        directory = chain(slot.readUInt16LE(26));
    }
    return name => {
        const slot = entry(directory, name);
        assert(!(slot[11] & 0x10), `${name} must be a file`);
        const bytes = chain(slot.readUInt16LE(26));
        const size = slot.readUInt32LE(28);
        assert(size > 0 && size <= bytes.length, `invalid length for ${name}`);
        return bytes.subarray(0, size);
    };
}

// Add one VFAT long-name slot before this file's short-name slot. ELKS
// lowercases bare short names on lookup, but preserves the case in a VFAT slot.
function preserveTempName(disk, name) {
    const sector = disk.readUInt16LE(11);
    const root = sector * (disk.readUInt16LE(14) + disk[16] * disk.readUInt16LE(22));
    const end = root + disk.readUInt16LE(17) * 32;
    let offset = root;
    while (offset < end && disk.toString('ascii', offset, offset + 11) !== name83(name)) offset += 32;
    assert(offset < end, `missing temporary file ${name}`);
    let free = offset;
    while (free < end && disk[free] !== 0) free += 32;
    assert(free + 32 < end, 'FAT12 root directory is full');
    disk.copyWithin(offset + 32, offset, free + 32);

    const slot = disk.subarray(offset, offset + 32);
    slot.fill(0xff);
    slot[0] = 0x41;
    slot[11] = 0x0f;
    slot[12] = 0;
    slot.writeUInt16LE(0, 26);
    slot[13] = disk.subarray(offset + 32, offset + 43).reduce(
        (sum, byte) => (((sum & 1) << 7) + (sum >> 1) + byte) & 0xff, 0
    );
    const characterOffsets = [1, 3, 5, 7, 9, 14, 16, 18, 20, 22, 24, 28, 30];
    for (let index = 0; index <= name.length; index++) {
        slot.writeUInt16LE(index === name.length ? 0 : name.charCodeAt(index), characterOffsets[index]);
    }
}

const floppy = upstreamImage('fd1440-fat.img', '637a1d07ac1b18c7e8fafbf64911ceaa5864a37c60e23878d498534ccaae366b');
const tool = fat16Reader(upstreamImage('hd32-fat.img', 'd588b4e1ef7eb023270bcb5e1e9b0362cba968fb42098456a7bd2c4fb9f5817d'));
const source = readFileSync(join(here, 'demo.c'), 'utf8');
const buildScript = readFileSync(join(here, 'build.sh'));
const bootScript = `export PATH=/:/bin
cd /
asm88 start.s L || exit 1
sh /bwbuild && echo BUILD-ONE-OK
exec /bin/sh -i
`;

let disk = appendBootopts(Uint8Array.from(floppy), 'init=/bin/sh /bwstart');
for (const [name, bytes] of [
    ['BWSTART', Buffer.from(bootScript)],
    ['BWBUILD', buildScript],
    ['DEMO.C', Buffer.from(source)],
    ['START.S', readFileSync(join(here, 'startup.s'))],
    ['CSTDIO.A', Buffer.alloc(0)],
    ['CTEMP1', Buffer.from(' ')],
    ['CTEMP2', Buffer.from(' ')],
    ...['C88', 'GEN88', 'ASM88', 'LINK88'].map(name => [name, tool(name)])
]) {
    disk = injectFile(disk, name, bytes);
}
disk = Buffer.from(disk);
for (const name of ['CTEMP1', 'CTEMP2']) preserveTempName(disk, name);
const args = process.argv.slice(2);
assert(args.length === 0 || (args.length === 2 && args[0] === '--write-floppy'),
    'Usage: node proof.mjs [--write-floppy output.img]');
const cleanFloppy = args.length ? Buffer.from(disk) : null;

const romBytes = buildBios().bytes;
function boot(image) {
    const machine = new I8086Machine(PCXT8086);
    installFloppyDriveType(machine);
    machine.loadRom(romBytes);
    machine.chips.fdc1.insert(0, image, {cylinders: 80, heads: 2, sectors: 18, bytesPerSector: 512});
    machine.reset();
    const terminal = new InteractiveConsole(machine, {perKeySteps: 12_000});
    const rows = () => terminal.screen().match(/.{80}/g).map(row => row.trim()).filter(Boolean);
    function waitFor(test, label) {
        for (let steps = 0; steps < 30_000_000; steps += 100_000) {
            if (test(rows())) return;
            terminal.spin(100_000);
        }
        assert.fail(`${label}:\n${rows().join('\n')}`);
    }
    function expectPrompt(marker) {
        waitFor(lines => lines.at(-1) === '#' && lines.includes(marker), marker);
    }
    expectPrompt('BUILD-ONE-OK');
    return {
        expectOutput(line) {
            assert.ok(rows().includes(line), rows().join('\n'));
        },
        command(line, marker) {
            assert.deepEqual(terminal.type(`${line}\n`), []);
            expectPrompt(marker);
        }
    };
}

const original = boot(disk);
original.expectOutput('42');

const editedSource = source.replace('6 * 7', '6 * 8');
assert.notEqual(editedSource, source);
original.command("sed 's/6 [*] 7/6 * 8/' demo.c > edit.c && echo SOURCE'-EDITED'", 'SOURCE-EDITED');
original.command("cp edit.c demo.c && sh bwbuild && echo BUILD-TWO'-OK'", 'BUILD-TWO-OK');
original.expectOutput('48');
original.command("sync && echo EDIT'-SYNCED'", 'EDIT-SYNCED');
const exported = Buffer.from(disk);
assert.equal(Buffer.from(readFile(exported, 'DEMO.C')).toString('utf8'), editedSource, 'synced guest source');
assert.equal(readFile(floppy, 'DEMO.C'), null, 'the publisher floppy remains unchanged');

const reopened = boot(exported);
reopened.expectOutput('48');
reopened.command("echo 'int main() { return unknown; }' > demo.c && echo INVALID'-SOURCE'", 'INVALID-SOURCE');
reopened.command("sh bwbuild || echo COMPILE'-REJECTED'", 'COMPILE-REJECTED');
reopened.expectOutput('C88-FAILED');
reopened.command("test ! -f demo && echo NO-STALE'-OUTPUT'", 'NO-STALE-OUTPUT');
reopened.command("sync && echo DISK'-SYNCED'", 'DISK-SYNCED');
assert.equal(readFile(exported, 'DEMO'), null, 'compiler failure must remove the old executable from disk');

if (cleanFloppy) writeFileSync(args[1], cleanFloppy, {flag: 'wx'});
console.log('On PC/XT, DeSmet C ran 42, rebuilt and persisted the edit to 48, rebuilt it after a cold boot, and rejected invalid C without leaving an executable.');
