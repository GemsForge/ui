#!/usr/bin/env node
// `gf-dev`: run an app's services with the GemsForge dev console (GemsForge/ui#80).
// Usage: gf-dev [--root <dir>]. Ctrl+C stops every service and the companion.
import { resolve } from 'node:path';
import { DevConfigError, startDevCompanion, loadDevConfig } from '../src/index.mjs';

const args = process.argv.slice(2);
const rootIndex = args.indexOf('--root');
const root = resolve(rootIndex >= 0 ? args[rootIndex + 1] ?? '.' : '.');

try {
  const config = loadDevConfig(root);
  const envPort = process.env.GF_DEV_CONTROL_PORT;
  const controlPort = envPort ? Number(envPort) : config.controlPort;
  if (!Number.isInteger(controlPort) || controlPort < 1 || controlPort > 65535) throw new DevConfigError('GF_DEV_CONTROL_PORT must be a port number from 1 to 65535.');
  const companion = await startDevCompanion({ root, config, controlPort });
  let stopping = false;
  const shutdown = async () => {
    if (stopping) return;
    stopping = true;
    console.log('[gf-dev] stopping services…');
    await companion.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
} catch (error) {
  console.error(`[gf-dev] ${error instanceof DevConfigError ? error.message : `could not start: ${error?.message ?? error}`}`);
  process.exit(1);
}
