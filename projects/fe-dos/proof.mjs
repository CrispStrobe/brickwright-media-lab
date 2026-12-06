// SPDX-License-Identifier: BSD-3-Clause
import {verifyInterpreter} from '../dos-guest-media/interpreter-proof.mjs';

await verifyInterpreter(import.meta.url, [['fe Lisp on DOS (8086)', '6 * 7 = 42', '5! = 120', 'fib(10) = 55']]);
