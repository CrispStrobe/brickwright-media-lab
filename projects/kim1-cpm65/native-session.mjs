// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {closeSync, openSync, readFileSync, statSync, unlinkSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {drives, rawDisk} from './profiles.mjs';
import {stageSourceDisk} from './stage-source.mjs';

const media = name => new URL(name, import.meta.url);

export function writeNewImage(file, bytes) {
    const fd = openSync(file, 'wx');
    try {
        try {
            writeFileSync(fd, bytes);
        } finally {
            closeSync(fd);
        }
    } catch (error) {
        unlinkSync(file);
        throw error;
    }
}

function readPinnedMedia(archive, kind, allowDevelopment, localMedia) {
    const archivePath = resolve(archive);
    const size = statSync(archivePath).size;
    const hash = bytes => createHash('sha256').update(bytes).digest('hex');
    const unpack = (name, maxBuffer = 34 * 1024 * 1024) =>
        execFileSync('unzip', ['-p', archivePath, name], {maxBuffer});
    const candidates = drives.flatMap(drive => {
        if (kind && drive.kind !== kind) return [];
        const inputs = [drive.original];
        if (allowDevelopment) inputs.unshift(JSON.parse(readFileSync(media(drive.kind + '-development.json'), 'utf8')));
        return inputs.filter(entry => entry.bytes === size).map(entry => ({drive, sha256: entry.sha256}));
    });
    if (candidates.length) {
        const sha256 = hash(readFileSync(archivePath));
        const drive = candidates.find(entry => entry.sha256 === sha256)?.drive;
        assert.ok(drive, 'CP/M-65 archive checksum mismatch');
        return {drive, disk: unpack(drive.disk), tape: unpack(drive.tape)};
    }
    assert.ok(localMedia && size <= localMedia.maxArchiveBytes, 'Expected a pinned CP/M-65 archive');
    const drive = drives.find(entry => entry.kind === kind);
    const verify = name => {
        const {bytes, sha256} = localMedia.members[name];
        const data = unpack(name, bytes);
        assert.ok(data.length === bytes && hash(data) === sha256, `CP/M-65 archive member checksum mismatch: ${name}`);
        return data;
    };
    return {drive, disk: verify(drive.disk), tape: verify(drive.tape)};
}

export async function openNativeSession({
    archive, source = null, sourceName, reopenImage, kind, allowDevelopment = true, localMedia
}) {
    const {drive, disk, tape} = readPinnedMedia(archive, kind, allowDevelopment, localMedia);

    const board = process.env.BW_BOARD_DIR || fileURLToPath(new URL('../../../bw-board/', import.meta.url));
    const {createKim1Machine, controlKim1Machine, stepKim1Machine} =
        await import(pathToFileURL(resolve(board, 'src/kim1-machine.js')));
    const machine = createKim1Machine('; KIM-1 expanded RAM\n0200: EA');
    const control = (verb, value) => assert.equal(controlKim1Machine(machine, verb, value), true, verb);

    function waitFor(prompt, action, budget) {
        const limit = machine.cpu.cycles + budget;
        let stalled = false;
        while (machine.cpu.cycles < limit && machine.running && !machine.error) {
            const start = machine.cpu.cycles;
            for (let count = 0; count < 200; count++) {
                if (stepKim1Machine(machine) <= 0) break;
            }
            const output = machine.ttyOutput;
            if (prompt.test(output)) return output;
            stalled = machine.cpu.cycles === start;
            if (stalled) break;
        }
        const output = machine.ttyOutput;
        let reason = `exceeded the ${budget} cycle budget`;
        if (stalled) reason = 'guest made no progress';
        if (!machine.running) reason = 'guest stopped';
        if (machine.error) reason = machine.error;
        throw new Error(`${action} did not reach its prompt (${reason}): ${JSON.stringify(output)}`);
    }

    function command(line, prompt) {
        control('clearTty');
        control('sendTty', line + '\r');
        return waitFor(prompt, line, 80_000_000);
    }

    const shell = /A>\s*$/;
    const mount = image => control(drive.mount, drive.kind === 'k1013' ? {drive: 0, image} : image);
    control('useBrickwrightRom');
    mount(disk);
    if (reopenImage) {
        const original = rawDisk(machine, drive.kind);
        assert.equal(statSync(reopenImage).size, original.length, 'Saved CP/M-65 disk size does not match the drive');
        const saved = readFileSync(reopenImage);
        assert.ok(saved.subarray(0, drive.bootBytes).equals(Buffer.from(original.subarray(0, drive.bootBytes))),
            'Saved CP/M-65 boot track does not match the drive');
        mount(saved);
    } else if (source !== null) {
        mount(stageSourceDisk(rawDisk(machine, drive.kind), drive.kind, source, sourceName));
    }
    control('loadProgram', tape.toString('utf8'));
    control('setTty', {enabled: true, baud: 300});
    waitFor(/KIM>/, 'KIM-1 monitor', 800_000);
    control('sendTty', '0200 G');
    waitFor(/CP\/M-65 for the KIM-1[\s\S]*A>\s*$/, 'CP/M-65 boot', 23_000_000);

    return {command, capture: () => rawDisk(machine, drive.kind)};
}
