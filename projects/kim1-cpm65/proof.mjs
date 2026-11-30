// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const board = process.env.BW_BOARD_DIR || fileURLToPath(new URL('../../../bw-board/', import.meta.url));
const engine = resolve(board, 'src/kim1-machine.js');
const url = file => new URL(file, import.meta.url);
const drives = [
  {kind: 'spi', file: 'spi.raw', mount: 'mountSD', tape: 'bootsd.pap', disk: 'diskimage.raw'},
  {kind: 'corsham', file: 'corsham.dsk', mount: 'mountCorshamDisk', tape: 'bootsdshield.pap', disk: 'CPM-BOOT.DSK'},
  {kind: 'k1013', file: 'k1013.imd', mount: 'mountK1013', tape: 'boot.pap', disk: 'diskimage.imd'}
];
const spiOnly = process.argv.includes('--spi-minimal');
const minimal = spiOnly || process.argv.includes('--minimal');
const selected = spiOnly ? drives.slice(0, 1) : drives;
const files = selected.flatMap(({kind, file}) => minimal ?
  [kind + '-minimal.zip', kind + '-minimal.json'] : [kind + '.pap', file]);
if (!existsSync(engine) || !files.every(file => existsSync(url(file)))) {
  console.log('Missing media or bw-board checkout with KIM-1 storage support');
  process.exit(2);
}
const {createKim1Machine, controlKim1Machine, stepKim1Machine} = await import(pathToFileURL(engine));
for (const {kind, file, mount, tape, disk} of selected) {
  const bundle = url(kind + '-minimal.zip');
  const unpack = member => execFileSync('unzip', ['-p', fileURLToPath(bundle), member], {maxBuffer: 34 * 1024 * 1024});
  if (minimal) {
    const manifest = JSON.parse(readFileSync(url(kind + '-minimal.json'), 'utf8'));
    const bytes = readFileSync(bundle);
    assert.equal(bytes.length, manifest.bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), manifest.sha256);
  }
  const machine = createKim1Machine('; KIM-1 expanded RAM\n0200: EA');
  controlKim1Machine(machine, 'useBrickwrightRom');
  const image = minimal ? unpack(disk) : readFileSync(url(file));
  if (!controlKim1Machine(machine, mount, kind === 'k1013' ? {drive: 0, image} : image)) {
    console.log('SKIP: pinned bw-board lacks the KIM-1 storage interfaces');
    process.exit(2);
  }
  const program = minimal ? unpack(tape).toString('utf8') : readFileSync(url(kind + '.pap'), 'utf8');
  controlKim1Machine(machine, 'loadProgram', program);
  controlKim1Machine(machine, 'setTty', {enabled: true, baud: 300});
  const run = (limit, stop) => {
    while (machine.cpu.cycles < limit && !machine.error && !stop.test(machine.ttyOutput)) stepKim1Machine(machine);
    assert.equal(machine.error, null);
  };
  run(800_000, /KIM>/);
  controlKim1Machine(machine, 'sendTty', '0200 G');
  run(23_000_000, /A>/);
  assert.match(machine.ttyOutput, /CP\/M-65 for the KIM-1[\s\S]*A>/, kind);
  const bootCycles = machine.cpu.cycles;
  controlKim1Machine(machine, 'sendTty', 'DIR\r');
  const listing = /A>DIR[\s\S]*HELLO +ASM[\s\S]*A>\s*$/i;
  run(bootCycles + 80_000_000, listing);
  assert.match(machine.ttyOutput, listing, kind);
  console.log(`${kind}: booted in ${bootCycles} cycles and DIR returned to A> at ${machine.cpu.cycles} cycles`);
  if (minimal) {
    const output = /A>TYPE HELLO.ASM[\s\S]*Hello, world![\s\S]*A>\s*$/i;
    controlKim1Machine(machine, 'sendTty', 'TYPE HELLO.ASM\r');
    run(machine.cpu.cycles + 80_000_000, output);
    assert.match(machine.ttyOutput, output);
    console.log(`${kind}: TYPE returned the contents of HELLO.ASM`);
  }
}
