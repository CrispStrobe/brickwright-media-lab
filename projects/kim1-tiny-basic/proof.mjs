#!/usr/bin/env node
// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {bootTinyBasic, parseListing} from './console.mjs';

const board = process.env.BW_BOARD_DIR;
assert.ok(board, 'Set BW_BOARD_DIR to a bw-board checkout.');
if (!existsSync(resolve(board, 'src/kim1-machine.js'))) {
    console.log('SKIP: this bw-board revision lacks the KIM-1 engine. Use the pin from the KIM CI job.');
    process.exit(2);
}

const source = readFileSync(new URL('total.bas', import.meta.url), 'utf8');
assert.deepEqual(parseListing(source.replace(/\n/g, '\r\n')), parseListing(source));
assert.deepEqual(parseListing(source.replace(/\n/g, '\r')), parseListing(source));
assert.throws(() => parseListing(source + 'RUN\n'), /Invalid or duplicate/);
assert.throws(() => parseListing(source + '10 END\n'), /Invalid or duplicate/);
assert.throws(() => parseListing('10 PRINT "' + 'X'.repeat(80) + '"'), /79 characters/);

const guest = await bootTinyBasic(board);
const expect = (line, output, prompt) => assert.match(guest.command(line, prompt), output);
expect('PRINT 7*6', /\r\n42\r\n/);
expect('PRINT -32767/256', /\r\n-127\r\n/);
expect('PRINT 32767/1', /\r\n32767\r\n/);
expect('PRINT 8/0', /Error 6/);
expect('IF -257<-256 THEN PRINT 91', /\r\n91\r\n/);
guest.loadListing(source);
assert.equal(guest.readListing(), source);
expect('RUN', /TOTAL42/);
expect('INPUT A', /[?]\s*$/, /[?]\s*$/);
guest.command('6');
expect('PRINT A+1', /\r\n7\r\n/);

guest.command('10 LET A=7');
const saved = guest.readListing();
assert.equal(saved, source.replace('A=6', 'A=7'));
const fresh = await bootTinyBasic(board);
assert.equal(fresh.readListing(), '');
fresh.loadListing(saved.replace(/\n/g, '\r\n'));
assert.equal(fresh.readListing(), saved);
assert.match(fresh.command('RUN'), /TOTAL49/);
assert.equal(guest.readListing(), saved);
console.log('KIM-1 Tiny BASIC passed arithmetic, serial LIST, an edited listing reloaded on a fresh machine, and RUN (49).');
