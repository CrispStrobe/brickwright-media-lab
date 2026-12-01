// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';

/** Capture ordered byte stores from the emulated RP2040 flash ROM during a console command. */
export function traceFlashCuts(device, {offset, length}, action) {
    const xip = 0x10000000;
    const original = device.flash.slice(0, offset + length);
    const writeUint8 = device.writeUint8;
    const writes = [];
    const operations = [];
    device.writeUint8 = function (address, value) {
        if (address >= xip + offset && address < xip + offset + length) {
            const registers = this.core.registers;
            // The RP2040 ROM puts the byte count in r1 for erase and r2 for program.
            // During program, r1 instead points to the SRAM source buffer.
            const erase = registers[1] >= 1 && registers[1] <= length;
            const remaining = erase ? registers[1] : registers[2];
            let op = operations.at(-1);
            if (!op || writes.length === op.start + op.size) {
                assert.ok(remaining > 0 && remaining <= length, 'flash operation has a valid byte count');
                op = {start: writes.length, address, size: remaining, erase};
                operations.push(op);
            }
            const index = writes.length - op.start;
            assert.equal(erase, op.erase, 'operation kind is stable');
            assert.equal(address, op.address + index, 'consecutive flash byte stores');
            assert.equal(remaining, op.size - index, 'flash byte count decrements');
            if (erase) assert.equal(value, 0xff);
            writes.push({offset: address - xip, value});
        }
        return writeUint8.call(this, address, value);
    };
    try {
        action();
    } finally {
        device.writeUint8 = writeUint8;
    }
    assert.ok(operations.some(op => op.erase), 'the transaction must erase flash');
    assert.ok(operations.some(op => !op.erase), 'the transaction must program flash');
    const last = operations.at(-1);
    assert.equal(writes.length, last.start + last.size, 'the last flash operation completed');
    const cuts = [...new Set(operations.flatMap(({start, size}) => [start, start + Math.floor(size / 2), start + size]))];
    const completed = device.flash.slice(0, original.length);
    return {
        operations: operations.length,
        totalWrites: writes.length,
        *samples() {
            const retained = original.slice();
            let applied = 0;
            for (const cut of cuts) {
                for (; applied < cut; applied++) retained[writes[applied].offset] = writes[applied].value;
                yield {cut, flash: retained.slice()};
            }
            assert.deepEqual(retained, completed, 'write trace reconstructs the saved flash exactly');
        }
    };
}
