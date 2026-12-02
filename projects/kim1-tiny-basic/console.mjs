// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const ttyBudget = 10_000_000;
// LIST can stream all of expanded RAM at the guest's 300-baud serial rate.
const listingBudget = 100_000_000;
const maxInput = 79; // LINBUF holds 80 bytes including the terminating NUL.
const prompt = />\s*$/;

function checkLine(line) {
    if (!/^[\x20-\x7e]*$/.test(line) || line.length > maxInput) {
        throw new Error(`Tiny BASIC input must be printable ASCII and at most ${maxInput} characters.`);
    }
}

export function parseListing(source) {
    const seen = new Set();
    return source.split(/\r\n?|\n/).map(line => line.trim()).filter(Boolean).map(line => {
        checkLine(line);
        const match = /^([1-9]\d{0,4}) +(.+)$/.exec(line);
        const number = Number(match?.[1]);
        if (!match || number > 32767 || seen.has(number)) {
            throw new Error(`Invalid or duplicate Tiny BASIC line: ${line}`);
        }
        seen.add(number);
        return line;
    });
}

export async function bootTinyBasic(board) {
    const engine = pathToFileURL(resolve(board, 'src/kim1-machine.js'));
    const {createKim1Machine, controlKim1Machine, stepKim1Machine} = await import(engine);
    const bytes = readFileSync(new URL('tinybasic.bin', import.meta.url));
    const firmware = ['; KIM-1 expanded RAM'];
    for (let offset = 0; offset < bytes.length; offset += 16) {
        const address = (0x0200 + offset).toString(16).padStart(4, '0');
        const hex = Array.from(bytes.subarray(offset, offset + 16), value => value.toString(16).padStart(2, '0'));
        firmware.push(address + ': ' + hex.join(' '));
    }
    const machine = createKim1Machine('; KIM-1 expanded RAM\n0200: EA');
    const control = (verb, value) => assert.equal(controlKim1Machine(machine, verb, value), true);
    const transcript = () => machine.ttyOutput.replace(/[^\x20-\x7e\r\n\t\b]/g, '');
    const wait = (predicate, budget = ttyBudget) => {
        const limit = machine.cpu.cycles + budget;
        while (!predicate() && machine.running && !machine.error && machine.cpu.cycles < limit) {
            const batch = machine.cpu.cycles + 2000;
            while (machine.running && !machine.error && machine.cpu.cycles < batch) stepKim1Machine(machine);
        }
        assert.equal(machine.error, null);
        assert.ok(predicate(), `Tiny BASIC did not return to a prompt: ${JSON.stringify(transcript())}`);
    };
    control('useBrickwrightRom');
    control('loadProgram', firmware.join('\n'));
    control('setTty', {enabled: true, baud: 300});
    wait(() => /KIM>\s*$/.test(transcript()));
    control('sendTty', '0200 G');
    wait(() => /Tiny BASIC[\s\S]*\r\n>\s*$/.test(transcript()));

    function command(line, ready = prompt, budget) {
        checkLine(line);
        control('clearTty');
        control('sendTty', line + '\r');
        wait(() => transcript().includes('\r\n') && ready.test(transcript()), budget);
        return transcript();
    }

    return {
        command,
        loadListing(source) {
            for (const line of parseListing(source)) {
                const reply = command(line);
                if (/\r\nError \d+/i.test(reply)) throw new Error(reply.trim());
            }
        },
        readListing() {
            const [, ...reply] = command('LIST', prompt, listingBudget).split(/\r\n/);
            reply.pop(); // The final line contains the guest prompt.
            const lines = parseListing(reply.join('\n'));
            return lines.length ? lines.join('\n') + '\n' : '';
        }
    };
}
