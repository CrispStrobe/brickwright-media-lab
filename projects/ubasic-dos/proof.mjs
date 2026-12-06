// SPDX-License-Identifier: BSD-3-Clause
import {verifyInterpreter} from '../dos-guest-media/interpreter-proof.mjs';

await verifyInterpreter(import.meta.url, [['42'], ['counting:', '1', '2', '3', '4', '5', '42', 'the answer']]);
