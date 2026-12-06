// SPDX-License-Identifier: BSD-3-Clause
import {verifyInterpreter} from '../dos-guest-media/interpreter-proof.mjs';

await verifyInterpreter(import.meta.url, [['partcl on DOS (8086)', '42', '120', '720']]);
