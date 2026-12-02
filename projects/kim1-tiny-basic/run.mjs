#!/usr/bin/env node
// SPDX-License-Identifier: MIT
import {readFileSync, writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {bootTinyBasic} from './console.mjs';

try {
    const {positionals, values} = parseArgs({
        options: {save: {type: 'string'}, 'list-only': {type: 'boolean'}},
        allowPositionals: true
    });
    if (positionals.length !== 1 || !process.env.BW_BOARD_DIR) {
        throw new Error('Usage: BW_BOARD_DIR=/path/to/bw-board node run.mjs PROGRAM.BAS [--list-only] [--save LISTING.BAS]');
    }
    const source = readFileSync(positionals[0], 'utf8');
    const guest = await bootTinyBasic(process.env.BW_BOARD_DIR);
    guest.loadListing(source);
    const listing = guest.readListing();
    if (!listing) throw new Error('The guest did not load a program.');
    if (values['list-only']) process.stdout.write(listing);
    else {
        const reply = guest.command('RUN');
        process.stdout.write(reply.replace(/^ *RUN\r+\n/i, '').replace(/>\s*$/, ''));
        if (/\r\nError \d+/i.test(reply)) throw new Error('Tiny BASIC reported a program error.');
    }
    if (values.save) writeFileSync(values.save, listing, {flag: 'wx'});
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
