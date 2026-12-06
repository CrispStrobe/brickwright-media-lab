// SPDX-License-Identifier: BSD-3-Clause
import {verifyInteractiveForth} from '../dos-guest-media/interactive-forth-proof.mjs';

await verifyInteractiveForth(import.meta.url, /8086 Forth 83 Model\s+Version 2\.1\.0/);
