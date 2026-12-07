// SPDX-License-Identifier: BSD-3-Clause
import assert from 'node:assert/strict';
import {mkdirSync, rmSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildRom, fromProject, sha256, verified} from './build-rom.mjs';

const upstream = new URL(fromProject('upstream.txt').toString('utf8').trim());
const recipe = JSON.parse(fromProject('brickwright-media.json'));
const releases = [
    {id: 'original', title: 'Steamboat Willie · Original', file: 'steamboat-org.bin', source: 'SteamboatWillieOrg.bin'},
    {id: 'extra-bw', title: 'Steamboat Willie · Extra BW', file: 'steamboat-extra-bw.bin', source: 'SteamboatWillieExtraBW.bin'}
];
const romName = 'steamboat.rom';

export function prepareMedia() {
    const {rom, decoder} = buildRom();
    const boot = {url: romName, sha256: sha256(rom)};
    const machineConfig = {...recipe.machineConfig, chips: recipe.machineConfig.chips.map(chip =>
        chip.kind === 'framebuffer' ? {...chip, nmi: true} : chip)};
    const variants = releases.map(({id, title, file, source}) => {
        const sd = verified(file);
        return {
            id, sd, manifest: {
                title, machine: recipe.machine, executionMode: 'functional', boot: true,
                license: recipe.license, machineConfig,
                program: {kind: 'rom', framebuffer: {
                    chip: 'vga', at: 0x2000, width: 100, height: 64, stride: 128, format: 'gray6'
                }},
                slots: {
                    rom: boot,
                    'sd-image': {url: new URL(source, upstream).href, sha256: sha256(sd)}
                }
            }
        };
    });
    return {rom, decoder, variants};
}

function packageFiles({rom, variants}) {
    const files = {
        [romName]: rom,
        LICENSE: verified('LICENSE'),
        'decoder.asm': verified('decoder.asm')
    };
    for (const file of ['boot.asm', 'build-rom.mjs', 'SHA256SUMS', 'SOURCE.md']) {
        files[file] = fromProject(file);
    }
    for (const {id, manifest} of variants) {
        files[`${id}.json`] = Buffer.from(JSON.stringify(manifest, null, 2) + '\n');
    }
    return Object.entries(files);
}

export function verifyPublication(prepared) {
    for (const [file, bytes] of packageFiles(prepared)) {
        assert.ok(fromProject(`media/${file}`).equals(bytes), `Published media/${file} differs from a fresh build`);
    }
}

export function writePackage(directory) {
    const files = packageFiles(prepareMedia());
    const output = resolve(directory);
    mkdirSync(output);
    try {
        for (const [file, bytes] of files) writeFileSync(join(output, file), bytes);
    } catch (error) {
        // This call created the directory. Clean up only its own incomplete output.
        rmSync(output, {recursive: true, force: true});
        throw error;
    }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
    assert.equal(process.argv.length, 3, 'Usage: node package.mjs NEW_OUTPUT_DIRECTORY');
    writePackage(process.argv[2]);
    console.log(`Built Original and Extra BW Machines manifests in ${process.argv[2]}.`);
}
