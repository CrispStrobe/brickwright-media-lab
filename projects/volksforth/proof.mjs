// SPDX-License-Identifier: BSD-3-Clause
import {verifyInteractiveForth} from '../dos-guest-media/interactive-forth-proof.mjs';

await verifyInteractiveForth(import.meta.url, /volksFORTH-83 rev\. 3\.81\.41/i);
