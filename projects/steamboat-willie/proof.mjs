// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const fromProject = name => readFileSync(new URL(name, import.meta.url));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const sums = new Map(fromProject('SHA256SUMS').toString('utf8').trim().split('\n').map(line => {
    const [digest, filename] = line.split('  ');
    return [filename, digest];
}));
function verified(name) {
    const bytes = fromProject(name);
    assert.equal(sha256(bytes), sums.get(name), `${name} SHA-256 mismatch`);
    return bytes;
}

const source = verified('decoder.asm').toString('utf8');
const original = verified('steamboat-org.bin');
const extraBW = verified('steamboat-extra-bw.bin');
const manifest = JSON.parse(fromProject('brickwright-media.json'));

function assembleDecoder() {
    // Change assembler syntax only. Preserve every instruction, data byte and
    // branch target from the upstream decoder.
    const normalized = source.replace(/\r\n/g, '\n').split('\n').map(line => {
        const commentAt = line.indexOf(';');
        const code = commentAt === -1 ? line : line.slice(0, commentAt);
        const comment = commentAt === -1 ? '' : line.slice(commentAt);
        return code.replace(/^\s*\.ORG\b/, '* =')
            .replace(/(?<!\w)\.(?!byte\b)([A-Za-z][A-Za-z0-9_]*)/g, 'local_$1') + comment;
    }).join('\n');
    const work = mkdtempSync(join(tmpdir(), 'steamboat-tass-'));
    try {
        const asm = join(work, 'decoder.asm');
        const bin = join(work, 'decoder.bin');
        writeFileSync(asm, normalized);
        execFileSync(process.env.TASS64 || '64tass', ['-c', '-b', '-o', bin, asm]);
        const decoder = readFileSync(bin);
        assert.equal(sha256(decoder), '4e809a725d45e387659a103500e013011144826e538eea211011d40236385d32');
        return decoder;
    } finally {
        rmSync(work, {recursive: true, force: true});
    }
}
const decoder = assembleDecoder();
assert.ok(process.env.BW_BOARD_DIR, 'Set BW_BOARD_DIR to the pinned Board checkout.');
const {runMediaBundle} = await import(pathToFileURL(resolve(process.env.BW_BOARD_DIR, 'src/machine-media.js')));

async function boot(sd) {
    const monitor = Buffer.alloc(32768);
    monitor.set([0xc6, 0xe2, 0x40]); // Upstream boot-ROM NMI handler: DEC $E2, RTI.
    monitor.writeUInt16LE(0x8000, 0x7ffa);
    monitor.writeUInt16LE(manifest.entry, 0x7ffc);
    const {machine, errors, applied} = await runMediaBundle(
        {...manifest, slots: {...manifest.slots, rom: 'vsync-monitor.bin'}},
        {[manifest.slots['sd-image']]: sd, 'vsync-monitor.bin': monitor}
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(applied.toSorted(), ['rom', 'sd-image']);
    assert.equal(machine.cpu.pc, manifest.entry);
    machine.mem.set(decoder, manifest.entry);
    return machine;
}

async function checkPlayback(label, sd, final) {
    const machine = await boot(sd);
    const vga = machine.chips.vga;
    const observations = new Map([
        [60, [7942, '3426aa042f1b81479f5aecb290b0ed2c181658fee7076165c42a18fe7abed9c3']],
        [120, [9998, '931238a0897fd059326ef1ed8cb8f9180cd70fd2e22e2af9e8555cdaa8821955']],
        [360, final]
    ]);
    for (let sync = 1; sync <= 360; sync++) {
        machine.advanceToMs(sync * 1000 / 60);
        machine.nmi();
        if (!observations.has(sync)) continue;
        const [writes, digest] = observations.get(sync);
        assert.equal(vga.frame, writes, `${label}: framebuffer bus writes at sync ${sync}`);
        assert.equal(sha256(vga.getFrame()), digest, `${label}: framebuffer contents at sync ${sync}`);
        assert.deepEqual(vga.getFrame(), machine.mem.subarray(0x2000, 0x4000));
        console.log(`${label} VSYNC ${sync}: ${writes} framebuffer writes, SHA-256 ${digest}`);
    }
}
await checkPlayback('Original', original, [32514, 'eb5bec5e3dccfbfcf3580751232b87279f81f059ad627b84648a6f9d171e6b68']);
await checkPlayback('Extra BW', extraBW, [32520, '1bbbbdfc4096796cf0b6ec41975dba67ee7dcabddd1171b160d83d7b5a03638c']);

const disconnected = await boot(original);
disconnected.advanceToMs(2000);
assert.deepEqual(disconnected.chips.vga.getFrame(), new Uint8Array(8192));
assert.equal(disconnected.chips.vga.frame, 6400, 'only the first screen clear completes without VSYNC');
console.log('Connected VSYNC advanced playback. Disconnecting it held the decoder at its first sync wait.');
