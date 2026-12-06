// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {drives, rawDisk} from './profiles.mjs';

const board = process.env.BW_BOARD_DIR || fileURLToPath(new URL('../../../bw-board/', import.meta.url));
const engine = resolve(board, 'src/kim1-machine.js');
const url = file => new URL(file, import.meta.url);
function boot({kind, mount}, image, program, emulator) {
  const {createKim1Machine, controlKim1Machine, stepKim1Machine} = emulator;
  const machine = createKim1Machine('; KIM-1 expanded RAM\n0200: EA');
  controlKim1Machine(machine, 'useBrickwrightRom');
  const media = kind === 'k1013' ? {drive: 0, image} : image;
  if (!controlKim1Machine(machine, mount, media)) {
    console.log('SKIP: pinned bw-board lacks the KIM-1 storage interfaces');
    process.exit(2);
  }
  controlKim1Machine(machine, 'loadProgram', program);
  controlKim1Machine(machine, 'setTty', {enabled: true, baud: 300});
  function run(limit, stop) {
    let previous;
    while (machine.cpu.cycles < limit && !machine.error) {
      const output = machine.ttyOutput;
      if (output !== previous && stop.test(output)) break;
      previous = output;
      if (stepKim1Machine(machine) <= 0) break;
    }
    assert.equal(machine.error, null);
    assert.match(machine.ttyOutput, stop, kind);
  }
  run(800_000, /KIM>/);
  controlKim1Machine(machine, 'sendTty', '0200 G');
  run(23_000_000, /CP\/M-65 for the KIM-1[\s\S]*A>\s*$/);
  return {machine, command(text, stop) {
    const start = machine.ttyOutput.length;
    controlKim1Machine(machine, 'sendTty', text + '\r');
    run(machine.cpu.cycles + 80_000_000, stop);
    return machine.ttyOutput.slice(start);
  }};
}

export async function verifyCpm65({minimal = false, spiOnly = false} = {}) {
  const selected = spiOnly ? drives.slice(0, 1) : drives;
  const files = selected.flatMap(({kind, file}) => minimal ?
    [kind + '-minimal.zip', kind + '-minimal.json'] : [kind + '.pap', file]);
  if (!existsSync(engine)) {
    console.log('SKIP: bw-board checkout lacks the KIM-1 emulator');
    return 2;
  }
  const missing = files.filter(file => !existsSync(url(file)));
  if (missing.length) {
    if (minimal) assert.fail(`Missing packaged CP/M-65 media: ${missing.join(', ')}`);
    console.log(`SKIP: Original CP/M-65 files missing: ${missing.join(', ')}. Run fetch.sh.`);
    return 2;
  }

  const emulator = await import(pathToFileURL(engine));
  for (const drive of selected) {
    const {kind, file, tape, disk, bootBytes} = drive;
    const bundle = url(kind + '-minimal.zip');
    const unpack = member => execFileSync('unzip', ['-p', fileURLToPath(bundle), member], {maxBuffer: 34 * 1024 * 1024});
    if (minimal) {
      const manifest = JSON.parse(readFileSync(url(kind + '-minimal.json'), 'utf8'));
      const bytes = readFileSync(bundle);
      assert.equal(bytes.length, manifest.bytes, `${kind}: packaged archive has the wrong size`);
      assert.equal(createHash('sha256').update(bytes).digest('hex'), manifest.sha256,
        `${kind}: packaged archive SHA-256 mismatch`);
    }
    const image = minimal ? unpack(disk) : readFileSync(url(file));
    const program = minimal ? unpack(tape).toString('utf8') : readFileSync(url(kind + '.pap'), 'utf8');
    const mounted = boot(drive, image, program, emulator);
    const bootCycles = mounted.machine.cpu.cycles;
    mounted.command('DIR', /A>DIR[\s\S]*HELLO +ASM[\s\S]*A>\s*$/i);
    console.log(`${kind}: booted in ${bootCycles} cycles and DIR returned to A> at ${mounted.machine.cpu.cycles} cycles`);
    if (minimal) {
      mounted.command('TYPE HELLO.ASM', /A>TYPE HELLO[.]ASM[\s\S]*Hello, world![\s\S]*A>\s*$/i);
      const raw = Uint8Array.from(rawDisk(mounted.machine, kind));
      assert.equal(raw.length, kind === 'spi' ? 32 * 1024 * 1024 : 512512);
      mounted.command('REN NOTES.ASM=HELLO.ASM', /A>REN NOTES[.]ASM=HELLO[.]ASM[\s\S]*A>\s*$/i);
      const saved = Uint8Array.from(rawDisk(mounted.machine, kind));
      assert.equal(saved.length, raw.length);
      assert.deepEqual(saved.subarray(0, bootBytes), raw.subarray(0, bootBytes));
      assert.notEqual(createHash('sha256').update(saved).digest('hex'), createHash('sha256').update(raw).digest('hex'));
      const reopened = boot(drive, saved, program, emulator);
      const listing = reopened.command('DIR', /A>DIR[\s\S]*NOTES +ASM[\s\S]*A>\s*$/i);
      assert.doesNotMatch(listing, /HELLO +ASM/i);
      reopened.command('TYPE NOTES.ASM', /A>TYPE NOTES[.]ASM[\s\S]*Hello, world![\s\S]*A>\s*$/i);
      console.log(`${kind}: reopened the saved raw disk with renamed file and preserved contents`);
    }
  }
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const spiOnly = process.argv.includes('--spi-minimal');
  process.exitCode = await verifyCpm65({spiOnly, minimal: spiOnly || process.argv.includes('--minimal')});
}
