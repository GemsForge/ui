// Node entry for @gemsforge/dev-companion (GemsForge/ui#80): load an app's gemsforge.dev.json, start its
// services and the loopback control server. The hosted entry (`./hosted`) never imports this file.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DevConfigError, validateDevConfig, validateTestClients } from './config.mjs';
import { GitStatus } from './git.mjs';
import { ServiceManager } from './services.mjs';
import { createControlServer } from './server.mjs';

export { DevConfigError, validateDevConfig, validateTestClients, publicClient, DEFAULTS } from './config.mjs';
export { ServiceManager, isListening } from './services.mjs';
export { findPortHolder, endPortHolder } from './ports.mjs';
export { GitStatus } from './git.mjs';
export { createControlServer, overallHealth } from './server.mjs';

export const CONFIG_FILE = 'gemsforge.dev.json';

/** Reads and validates `<root>/gemsforge.dev.json`. Throws {@link DevConfigError} with a readable message. */
export function loadDevConfig(root) {
  const path = resolve(root, CONFIG_FILE);
  if (!existsSync(path)) throw new DevConfigError(`No ${CONFIG_FILE} in ${root}. See the @gemsforge/dev-companion README.`);
  let raw;
  try { raw = JSON.parse(readFileSync(path, 'utf8')); } catch { throw new DevConfigError(`${CONFIG_FILE} is not valid JSON.`); }
  return validateDevConfig(raw);
}

/**
 * Reads the Git-ignored local test-client file. A missing file is not an error (sign-in is optional);
 * an invalid one disables sign-in with a message that never echoes the file's contents.
 * @returns {{ clients: { id: string, label: string, email: string, password: string }[], error: string | null }}
 */
export function readLocalClients(root, testClients) {
  if (!testClients) return { clients: [], error: null };
  const path = resolve(root, testClients.localFile);
  if (!existsSync(path)) return { clients: [], error: `No synthetic test clients yet. Add them to ${testClients.localFile} (Git-ignored).` };
  try {
    return { clients: validateTestClients(JSON.parse(readFileSync(path, 'utf8')), testClients), error: null };
  } catch (error) {
    const reason = error instanceof DevConfigError ? ` ${error.message}` : '';
    return { clients: [], error: `${testClients.localFile} is not valid.${reason}` };
  }
}

/**
 * Starts an app's services and its control server.
 * @param {object} options
 * @param {string} options.root Repository root holding gemsforge.dev.json.
 * @param {import('./config.d.ts').DevConfig} [options.config] Already validated config; loaded from root when omitted.
 * @param {number} [options.controlPort] Overrides `config.controlPort` (the CLI reads GF_DEV_CONTROL_PORT).
 * @param {(line: string) => void} [options.log]
 * @param {boolean} [options.startServices] Start every service immediately (default true).
 */
export async function startDevCompanion({ root, config = loadDevConfig(root), controlPort = config.controlPort, log = console.log, startServices = true }) {
  const token = randomBytes(32).toString('hex');
  const { clients, error: clientsError } = readLocalClients(root, config.testClients);
  const width = Math.max(...config.services.map((s) => s.id.length));
  const services = new ServiceManager({
    services: config.services,
    root,
    env: { GF_DEV_CONTROL_PORT: String(controlPort), GF_DEV_CONTROL_TOKEN: token, GF_DEV_PREFIX: config.routePrefix },
    onOutput: (id, line) => log(`[${id.padEnd(width)}] ${line}`),
    onEvent: (id, event) => log(`[gf-dev] ${id} ${event}`),
  });
  const git = config.git ? new GitStatus({ root, config: config.git }) : null;
  const server = createControlServer({ config, token, services, git, clients, clientsError });
  await new Promise((done, fail) => {
    server.once('error', (error) => fail(error.code === 'EADDRINUSE'
      ? new DevConfigError(`Port ${controlPort} is in use. Set GF_DEV_CONTROL_PORT or controlPort in ${CONFIG_FILE}.`)
      : error));
    server.listen(controlPort, '127.0.0.1', done);
  });
  log(`[gf-dev] ${config.app} dev console companion on 127.0.0.1:${controlPort} (loopback only)`);
  if (clientsError) log(`[gf-dev] ${clientsError}`);
  if (startServices) await services.startAll();
  const stop = async () => {
    await services.stopAll();
    await new Promise((done) => server.close(() => done()));
  };
  return { config, services, git, server, token, stop };
}
