// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const fromProject = filename => readFileSync(new URL(filename, import.meta.url));
const json = filename => JSON.parse(fromProject(filename));
const {sha256: helloDigest, bytes: helloSize} = json('brickwright-media.json').slots.flash;
const identities = {
    hello: [helloDigest, helloSize],
    parcel: ['315b9d68aca4b1334ee21bd9616e19a63d00deb136fb08fddb586b13fe2f62a4', 108032]
};

function verifiedFirmware(name) {
    const filename = `${name}.uf2`;
    const manifest = json(`${name}.json`);
    const [sha256, size] = identities[name];
    assert.equal(manifest.machine, 'rp2040js');
    assert.equal(manifest.executionMode, 'functional');
    assert.equal(manifest.boot, true);
    assert.deepEqual(manifest.program, {kind: 'uf2', console: 'uart0', lineEnding: 'lf'});
    assert.deepEqual(manifest.slots.flash, {url: filename, sha256, bytes: size});
    const bytes = fromProject(filename);
    assert.equal(bytes.length, size, `${filename} length`);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, `${filename} SHA-256 mismatch`);
    return bytes;
}

const hello = verifiedFirmware('hello');
const parcel = verifiedFirmware('parcel');
const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const {createRp2040jsAdapter} = await import(pathToFileURL(join(board, 'src/rp2040js-adapter.js')));
const {parseUF2, FLASH_BASE} = await import(pathToFileURL(join(board, 'src/uf2.js')));

function boot(bytes) {
    const {base, image} = parseUF2(bytes);
    assert.equal(base, FLASH_BASE);
    const adapter = createRp2040jsAdapter();
    let output = '';
    adapter.onSerial(byte => { output += String.fromCharCode(byte); });
    adapter.bootFromFlash(image);
    return {
        waitFor(suffix) {
            for (let i = 0; i < 1000 && !output.endsWith(suffix); i++) adapter.advanceNs(100_000);
            assert.ok(output.endsWith(suffix), `Expected UART to end with ${JSON.stringify(suffix)}. Got ${JSON.stringify(output)}`);
            assert.equal(adapter.takeResetRequest(), null);
            return output;
        },
        send(text) { adapter.sendSerial(Buffer.from(text)); }
    };
}

const exit = '\x1elogo-exit 0\n';
assert.equal(boot(hello).waitFor(exit), `Hello from Pico Logo\n${exit}`);

const instructions = 'Four parcels weigh 2 3 4 5. Balance the two shelves.\n';
const prompt = index => `Parcel weight ${index + 2} Choose blue or gold.\n`;
const cases = [
    {inputs: ['bLuE\r', 'gold\r\n', 'gold\n', 'BLUE\n'], totals: [[2, 0], [2, 3], [2, 7], [7, 7]],
        result: 'Balanced delivery!\n'},
    {inputs: Array(4).fill('blue\n'), totals: [[2, 0], [5, 0], [9, 0], [14, 0]], result: 'Uneven delivery.\n'},
    {inputs: ['red\n'], totals: [], result: 'Delivery ended. Enter parcel to start again.\n'},
    {inputs: ['\x04'], totals: [], result: 'Delivery ended.\n'}
];
for (const {inputs, totals, result} of cases) {
    const guest = boot(parcel);
    let expected = instructions;
    for (const [index, input] of inputs.entries()) {
        expected += prompt(index);
        assert.equal(guest.waitFor(prompt(index)), expected);
        guest.send(input);
        if (totals[index]) {
            const [blue, gold] = totals[index];
            expected += `Blue ${blue} Gold ${gold}\n`;
        }
    }
    assert.equal(guest.waitFor(exit), expected + result + exit);
}
console.log('Published Pico Logo passed Hello and four Parcel UART journeys.');
