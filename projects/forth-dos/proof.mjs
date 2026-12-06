// SPDX-License-Identifier: BSD-3-Clause
import {verifyInterpreter} from '../dos-guest-media/interpreter-proof.mjs';

await verifyInterpreter(import.meta.url, [
    ['zForth on DOS (8086)', '49 42 64 5 4 3 2 1'],
    ['zForth on DOS (8086)', 'pins-set']
], [[0x37b, 1], [0x37d, 0], [0x37f, 1], [0x37a, 42]]);
