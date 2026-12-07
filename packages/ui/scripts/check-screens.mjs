#!/usr/bin/env node
// Fails when a screen contract is invalid, has no story next to it, or its story misses a state
// (GemsForge/ui#16). Usage: node scripts/check-screens.mjs [screens-dir] [contracts-dir]
// Run by `npm run check` after the build (it imports dist/), so CI runs it through `npm run verify`.
// Screens live next to their stories, in stories/screens/ by default.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkScreens } from '../dist/screens/index.js';

const [screensArg, contractsArg] = process.argv.slice(2);
const screensDir = screensArg ? resolve(screensArg) : fileURLToPath(new URL('../stories/screens/', import.meta.url));
const contractsDir = contractsArg ? resolve(contractsArg) : fileURLToPath(new URL('../contracts/', import.meta.url));
const errors = checkScreens({ screensDir, contractsDir });
if (errors.length) {
  console.error(`Screen contracts: ${errors.length} problem(s)`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}
console.log('Screen contracts: valid.');
