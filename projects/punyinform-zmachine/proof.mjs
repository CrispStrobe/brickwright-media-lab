// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(readFileSync(join(here, 'brickwright-media.json'), 'utf8'));
const scratch = mkdtempSync(join(tmpdir(), 'media-lab-relay-room-'));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const run = (file, args, options = {}) => execFileSync(file, args, {
    cwd: scratch, encoding: 'utf8', timeout: 60_000, ...options
});

function unpack(name, digest, compression = 'gz') {
    const archive = join(here, `${name}-source.tar.${compression}`);
    assert.equal(sha256(readFileSync(archive)), digest, name);
    const target = join(scratch, name);
    mkdirSync(target);
    run('tar', ['-xf', archive, '-C', target, '--strip-components=1']);
    return target;
}

try {
    const inform = unpack('inform6', '3f6823cc9d770d6d8ab9a080aeeb7f9e7be526c6c08836a5971e0e7622f5a265');
    const puny = unpack('punyinform', 'e2a6eeeb3d02fed557a65b64752720897b4b5bef7ba03d44a12abff30da61f35');
    const frotz = unpack('frotz', '95dd776d7e2b7b0283b21bb8c41c20ffb12249d9d913f619481bc06abbc3c6a4', 'xz');
    assert.deepEqual(readFileSync(join(here, 'LICENSE.punyinform')), readFileSync(join(puny, 'LICENSE')));
    const compiler = join(scratch, 'inform');
    const sources = readdirSync(inform).filter(file => file.endsWith('.c')).map(file => join(inform, file));
    run(process.env.CC || 'cc', ['-std=c99', '-O2', ...sources, '-o', compiler]);
    run('make', ['-C', frotz, '-j2', 'dumb']);
    const interpreter = join(frotz, 'dfrotz');
    const compile = (source, output) => run(compiler, ['-v5', `+include_path=${join(puny, 'lib')}`, source, output]);
    const play = (story, commands, args = []) => run(interpreter, ['-m', '-p', '-Z', '3', ...args, story], {
        input: [...commands, 'quit', 'yes', ''].join('\n')
    });

    const source = join(here, manifest.slots.source);
    const story = join(scratch, 'relay-room.z5');
    assert.match(compile(source, story), /Inform 6\.44/);
    const expected = manifest.slots.story;
    const bytes = readFileSync(story);
    assert.equal(bytes[0], 5, 'Z-machine version');
    assert.equal(bytes.length, expected.size);
    assert.equal(sha256(bytes), expected.sha256);
    assert.deepEqual(bytes, readFileSync(join(here, expected.url)));

    const open = 'The relay is open. The lamp is dark.';
    const closed = 'The relay is closed. The lamp glows green.';
    const walkthrough = play(story, [
        'take jumper', 'north', 'examine relay', 'save', 'open.qzl',
        'put jumper in relay', 'examine relay', 'save', 'closed.qzl'
    ]);
    assert.ok(walkthrough.includes(open), walkthrough);
    assert.ok(walkthrough.indexOf(closed) > walkthrough.indexOf(open), walkthrough);
    for (const [save, state, inventory] of [
        ['open.qzl', open, /carrying a jumper/],
        ['closed.qzl', closed, /empty handed/]
    ]) {
        const saved = readFileSync(join(scratch, save));
        assert.equal(saved.toString('ascii', 0, 4), 'FORM');
        assert.equal(saved.toString('ascii', 8, 12), 'IFZS');
        const restored = play(story, ['examine relay', 'inventory'], ['-L', save]);
        assert.ok(restored.includes(state), restored);
        assert.match(restored, inventory);
    }

    const editedSource = join(scratch, 'edited.inf');
    const editedStory = join(scratch, 'edited.z5');
    writeFileSync(editedSource, readFileSync(source, 'utf8').replaceAll('glows green', 'glows amber'));
    compile(editedSource, editedStory);
    assert.notEqual(sha256(readFileSync(editedStory)), expected.sha256);
    const edited = play(editedStory, ['take jumper', 'north', 'put jumper in relay', 'examine relay']);
    assert.match(edited, /The relay is closed\. The lamp glows amber\./);
    assert.doesNotMatch(edited, /glows green/);
    console.log('Relay Room reproduced its story bytes, restored both puzzle states in fresh Frotz processes, and ran an edited story.');
} finally {
    rmSync(scratch, {recursive: true, force: true});
}
