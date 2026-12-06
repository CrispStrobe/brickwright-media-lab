// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const board = process.env.BW_BOARD_DIR || fileURLToPath(new URL('../../../bw-board/', import.meta.url));
const engine = resolve(board, 'src/ace-kim-machine.js');
if (!existsSync(engine)) {
  console.log('SKIP: pinned bw-board lacks the ACE KIM machine');
  process.exit(2);
}

const manifest = JSON.parse(readFileSync(new URL('brickwright-media.json', import.meta.url), 'utf8'));
function firmware(slot) {
  const file = manifest.slots[slot];
  const component = manifest.components.find(item => item.file === file);
  assert.match(component?.sha256 || '', /^[a-f0-9]{64}$/, `Missing SHA-256 pin for ${file}`);
  const bytes = readFileSync(new URL(file, import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), component.sha256, `${file} SHA-256 mismatch`);
  return bytes;
}

const bios = firmware('bios');
const monitor = firmware('monitor');
const {AceKimMachine} = await import(pathToFileURL(engine));
const machine = new AceKimMachine({bios, monitor});
const lcd = () => machine.lcd.text.join(' ');
// Physical 74C922 key codes from the KC Monitor's kim.inc.
const keys = [
  'LEFT', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'RIGHT',
  'F', 'E', 'D', 'C', 'ESC', 'INS', 'PGUP', 'A', 'UP', 'DEL', 'PGDN', 'B'
];
function press(key) {
  const code = keys.indexOf(key);
  assert.notEqual(code, -1, `Unknown ACE KIM test key ${key}`);
  machine.pressKey(code);
  machine.run(100_000);
}
const enterHex = text => [...text].forEach(press);

machine.run(1_300_000);
assert.match(lcd(), /ESC TO START/i);
console.log(lcd());
press('ESC');
assert.match(lcd(), /\$0800: \$00/);
console.log(lcd());
press('INS');
enterHex('5A');
press('INS');
assert.equal(machine.ram[0x0800], 0x5a);
console.log('$0800 = $5A');

enterHex('0810');
press('INS');
// LDA #$2A, STA $0880, RTS. Enter all six bytes through the keypad.
for (const byte of ['A9', '2A', '8D', '80', '08', '60']) {
  enterHex(byte);
  press('RIGHT');
}
press('INS');
assert.deepEqual([...machine.ram.subarray(0x0810, 0x0816)], [0xa9, 0x2a, 0x8d, 0x80, 0x08, 0x60]);
enterHex('0810');
assert.equal(machine.ram[0x0880], 0);
press('UP');
assert.equal(machine.ram[0x0880], 42);
assert.match(lcd(), /\$0810: \$A9/);

machine.reset();
machine.run(1_300_000);
assert.match(lcd(), /ESC TO START/i);
press('ESC');
enterHex('0811');
press('INS');
enterHex('36');
press('INS');
enterHex('0810');
press('UP');
assert.equal(machine.ram[0x0880], 54);
enterHex('0880');
assert.match(lcd(), /\$0880: \$36/);
console.log('Keypad program returned to the monitor and stored 42. The edited program stored 54 after reset.');

if (process.argv.includes('--serial')) {
  machine.reset();
  let transcript = '';
  machine.serial.hooks.onTx = byte => { transcript += String.fromCharCode(byte); };
  machine.run(1_300_000);
  assert.match(transcript, /ESC TO START/);
  function send(text) {
    const start = transcript.length;
    for (const char of text) {
      machine.serial.rxPush(char.charCodeAt(0));
      machine.run(10_000);
      assert.equal(machine.serial.rdrf, false, 'ACE KIM monitor did not read the ACIA byte');
    }
    const response = transcript.slice(start);
    assert.match(response, /> $/);
    return response;
  }

  send('\x1b');
  assert.match(lcd(), /\$0800: \$5A/);
  send('0811: 2A\r');
  assert.equal(machine.ram[0x0811], 0x2a);
  enterHex('0810');
  press('UP');
  assert.equal(machine.ram[0x0880], 42);
  assert.match(send('0880\r'), /0880:\s*2A/);

  enterHex('0880');
  press('INS');
  enterHex('3F');
  press('INS');
  assert.match(lcd(), /\$0880: \$3F/);
  assert.match(send('0880\r'), /0880:\s*3F/);
  console.log('Serial edits ran from the keypad, and the serial monitor read the subsequent keypad edit.');
}
