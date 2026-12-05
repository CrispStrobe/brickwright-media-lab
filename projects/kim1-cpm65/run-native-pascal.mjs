// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {openNativeSession, writeNewImage} from './native-session.mjs';

const {positionals: [archive, sourceFile, ...extra], values} = parseArgs({
    allowPositionals: true,
    options: {drive: {type: 'string', default: 'spi'}, 'save-image': {type: 'string'}, 'reopen-image': {type: 'string'}}
});
const {drive: kind, 'save-image': saveImage, 'reopen-image': reopenImage} = values;
const supportedDrives = ['spi', 'corsham', 'k1013'];
if (!archive || extra.length || !supportedDrives.includes(kind) || saveImage === '' || reopenImage === '' ||
    (reopenImage && (sourceFile || saveImage))) {
    const driveOption = `[--drive ${supportedDrives.join('|')}]`;
    console.error(`Usage: node run-native-pascal.mjs ${driveOption} [--save-image output.img] archive.zip [source.pas]`);
    console.error(`       node run-native-pascal.mjs ${driveOption} --reopen-image saved.img archive.zip`);
    process.exit(2);
}

const localMedia = JSON.parse(readFileSync(new URL(`${kind}-pascal-local.json`, import.meta.url), 'utf8'));
const source = reopenImage ? null : readFileSync(sourceFile || new URL('demo.pas', import.meta.url), 'utf8');
const {command, capture} = await openNativeSession({
    archive, kind, allowDevelopment: false, source, sourceName: 'DEMO.PAS', reopenImage, localMedia
});
const shell = /A>\s*$/;
const listed = (extension, listing) =>
    assert.match(listing, new RegExp(`(?:^|[\\r\\n])A: DEMO +${extension}\\b`, 'i'));

if (!reopenImage) {
    const compile = command('PINT PASC.OBB DEMO.PAS DEMO.OBP', shell);
    assert.match(compile, /Compilation successful\.[\s\S]*No compilation errors/i, compile);
    listed('OBP', command('DIR DEMO.OBP', shell));
    const load = command('PLOAD DEMO.OBP DEMO.OBB', shell);
    assert.match(load, /(?:^|\r?\n)Success\.[\s\S]*A>\s*$/, load);
}
listed('OBB', command('DIR DEMO.OBB', shell));
const execution = command('PINT DEMO.OBB', shell);
const output = /^PINT DEMO\.OBB[\r\n]+Pascal-M interpreter for CP\/M-65: [0-9A-F]+ bytes free[\r\n]+([\s\S]+?)A>\s*$/.exec(execution);
assert.ok(output, `Pascal-M did not run DEMO.OBB: ${execution}`);
const fault = /(?:^|\n)(?:Out of stack|Not implemented|Div by zero|Case index|Write to nil) at [0-9A-F]{4}\r?[\r\n]*$/i;
assert.doesNotMatch(output[1], fault, execution);
if (saveImage) writeNewImage(saveImage, capture());
process.stdout.write(output[1].replace(/\r/g, '').trimEnd() + '\n');
