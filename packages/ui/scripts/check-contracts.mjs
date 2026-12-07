#!/usr/bin/env node
// Fails when a contract is invalid or a component has no contract (GemsForge/ui#2).
// Usage: node scripts/check-contracts.mjs [contracts-dir] [components-dir]
// Run by `npm run check` (after the TypeScript build, since it imports dist/), so CI runs it through
// `npm run verify`. The folders default to this package's.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkContracts, loadContracts } from '../dist/contracts/index.js';

const [contractsArg, componentsArg] = process.argv.slice(2);
const contractsDir = contractsArg ? resolve(contractsArg) : fileURLToPath(new URL('../contracts/', import.meta.url));
const componentsDir = componentsArg ? resolve(componentsArg) : fileURLToPath(new URL('../src/components/', import.meta.url));
const errors = checkContracts({ contractsDir, componentsDir });
if (errors.length) {
  console.error(`Component contracts: ${errors.length} problem(s)`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}
console.log(`Component contracts: ${loadContracts(contractsDir).size} valid.`);
