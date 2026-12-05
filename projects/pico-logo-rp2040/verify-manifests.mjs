// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {once} from 'node:events';

const [output, brickwright] = process.argv.slice(2);
assert.ok(brickwright, 'Pass the build output and the Brickwright checkout.');
const moduleDir = resolve(brickwright, 'overlay/scratch-gui/src/lib/bw-machines');
const {activateConfig} = await import(pathToFileURL(join(moduleDir, 'activate.js')));
const {fromMediaManifest} = await import(pathToFileURL(join(moduleDir, 'importers.js')));

const assets = new Map();
for (const name of ['hello', 'parcel']) {
    for (const filename of ['brickwright-media.json', 'logo_pico.uf2']) {
        assets.set(`/${name}/${filename}`, await readFile(join(output, name, filename)));
    }
}
const server = createServer((request, response) => {
    const bytes = assets.get(request.url);
    response.writeHead(bytes ? 200 : 404);
    response.end(bytes);
});
server.listen(0, '127.0.0.1');
try {
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/`;
    for (const name of ['hello', 'parcel']) {
        const baseUrl = base + name + '/';
        const response = await fetch(baseUrl + 'brickwright-media.json');
        assert.equal(response.status, 200);
        const config = fromMediaManifest(await response.json(), {baseUrl});
        assert.equal(config.slots.flash.url, baseUrl + 'logo_pico.uf2');
        assert.match(config.slots.flash.sha256, /^[a-f0-9]{64}$/);
        const {debugRunnerOptions} = await activateConfig(config);
        assert.equal(debugRunnerOptions.targetKind, 'rp2040js');
        const key = `/${name}/logo_pico.uf2`;
        assert.deepEqual(Buffer.from(debugRunnerOptions.bootMedia.bytes), assets.get(key));
        const local = JSON.parse(await readFile(join(output, name, 'brickwright-local.json'), 'utf8'));
        const localBoot = await activateConfig(fromMediaManifest(local));
        assert.equal(localBoot.debugRunnerOptions.targetKind, 'rp2040js');
        assert.deepEqual(Buffer.from(localBoot.debugRunnerOptions.bootMedia.bytes), assets.get(key));
        const modified = Buffer.from(assets.get(key));
        modified[288] ^= 1;
        assets.set(key, modified);
        await assert.rejects(activateConfig(config), /flash: sha256 mismatch/);
    }
    console.log('Both projects import from hosted and self-contained manifests and reject tampered firmware.');
} finally {
    server.close();
}
