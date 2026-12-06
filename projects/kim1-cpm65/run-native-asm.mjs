// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {openNativeSession, writeNewImage} from './native-session.mjs';

const media = name => new URL(name, import.meta.url);
const {positionals, values} = parseArgs({
    allowPositionals: true,
    options: {
        'save-image': {type: 'string'}, 'reopen-image': {type: 'string'},
        'stage-source': {type: 'boolean'}
    }
});
const [archive = fileURLToPath(media('corsham-development.zip')), sourceFile, ...extra] = positionals;
const {'save-image': saveImage, 'reopen-image': reopenImage, 'stage-source': stageSource} = values;
if (extra.length || saveImage === '' || reopenImage === '' || (reopenImage && (sourceFile || saveImage || stageSource))) {
    console.error('Usage: node run-native-asm.mjs [--stage-source] [--save-image output.img] [CP/M-65 ZIP [program.asm]]');
    console.error('       node run-native-asm.mjs --reopen-image saved.img [CP/M-65 ZIP]');
    process.exit(2);
}

function prepareEditorLines(source) {
    const lines = source.split(/\r\n|\n|\r/).filter(line => line.trim());
    assert.ok(lines.length > 0 && lines.length <= 999, 'Provide 1 to 999 nonempty source lines');
    return lines.map((line, index) => {
        const input = `${(index + 1) * 10} ${line.replace(/\t/g, ' ')}`;
        assert.match(input, /^[\x20-\x7e]{1,125}$/, `Source line ${index + 1} exceeds BEDIT’s ASCII input limit`);
        return input;
    });
}
const source = reopenImage ? null : readFileSync(sourceFile || media('native-demo.asm'), 'utf8');
const editorLines = !reopenImage && !stageSource ? prepareEditorLines(source) : null;

const {command, capture} = await openNativeSession({archive, source: stageSource ? source : null, reopenImage});
const shell = /A>\s*$/;
const editor = /(?:^|\n)\*?>\s*$/;

if (editorLines) {
    assert.match(command('BEDIT', editor), /Basic Text Editor/);
    for (const line of editorLines) {
        assert.match(command(line, editor), /\r\n\*>\s*$/, `BEDIT did not accept ${line}`);
    }
    assert.match(command('SAVE BWDEMO.ASM', editor), /Saving BWDEMO\.ASM[\r\n]+>\s*$/);
    command('QUIT', shell);
}

if (!reopenImage) {
    const assembly = command('ASM BWDEMO.ASM BWDEMO.COM', shell);
    assert.match(assembly, /Writing binary\.\.\.[\s\S]*Done\./, assembly);
}
assert.match(command('DIR BWDEMO.COM', shell), /BWDEMO\s+COM/, 'Disk does not contain BWDEMO.COM');

const execution = command('BWDEMO', shell);
const output = execution.replace(/^BWDEMO[\r\n]+/, '').replace(shell, '');
assert.doesNotMatch(output, /(?:^|[\r\n])BWDEMO\?(?:[\r\n]|$)/, 'CP/M-65 did not launch BWDEMO.COM');
if (saveImage) writeNewImage(saveImage, capture());
process.stdout.write(output + (output.endsWith('\n') ? '' : '\n'));
