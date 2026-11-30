import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const [source, output, ...extra] = process.argv.slice(2);
assert(source && output && !extra.length, 'Usage: node make-image.mjs STAGED-SRC OUTPUT.IMG');
const board = resolve(process.env.BW_BOARD_DIR || fileURLToPath(new URL('../../../bw-board', import.meta.url)));
const {injectFile, readFile} = await import(pathToFileURL(join(board, 'src/dos-fat-inject.js')));
const built = readFileSync(join(source, 'BOOT/MSBOOT.BIN'));
// MSBOOT.BIN is assembled at 7C00h with padding before the boot sector.
const sector = built.subarray(0x7c00, 0x7e00);
assert.equal(sector.length, 512, 'boot sector size');
assert.equal(sector.readUInt16LE(510), 0xaa55, 'boot signature');

let disk = new Uint8Array(360 * 1024);
disk.set(sector);
const header = new DataView(disk.buffer);
header.setUint16(11, 512, true);
disk[13] = 2;
header.setUint16(14, 1, true);
disk[16] = 2;
header.setUint16(17, 112, true);
header.setUint16(19, 720, true);
disk[21] = 0xfd;
header.setUint16(22, 2, true);
header.setUint16(24, 9, true);
header.setUint16(26, 2, true);
header.setUint32(28, 0, true);
header.setUint32(32, 0, true);
disk[36] = 0;

// Mark both FAT12 copies with the disk's media byte and reserved entries.
disk.set([0xfd, 0xff, 0xff], 512);
disk.set([0xfd, 0xff, 0xff], 1536);

for (const [name, bytes] of [
    ['IO.SYS', readFileSync(join(source, 'BIOS/IO.SYS'))],
    ['MSDOS.SYS', readFileSync(join(source, 'DOS/MSDOS.SYS'))],
    ['COMMAND.COM', readFileSync(join(source, 'CMD/COMMAND/COMMAND.COM'))],
    ['AUTOEXEC.BAT', Buffer.from('@echo off\r\nver\r\n')]
]) {
    assert(bytes.length > 0, `empty ${name}`);
    disk = injectFile(disk, name, bytes);
    assert.deepEqual(Buffer.from(readFile(disk, name)), bytes);
}
// The first two root entries hold the read-only, hidden system files.
disk[5 * 512 + 11] = 0x07;
disk[5 * 512 + 32 + 11] = 0x07;

writeFileSync(output, disk, {flag: 'wx'});
console.log(`Wrote the 360 KiB MS-DOS floppy to ${output}`);
