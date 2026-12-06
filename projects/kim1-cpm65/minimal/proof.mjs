// SPDX-License-Identifier: MIT
import {verifyCpm65} from '../proof.mjs';

try {
  process.exitCode = await verifyCpm65({minimal: true});
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
