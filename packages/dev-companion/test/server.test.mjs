// Runs the real companion against synthetic child processes on loopback.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startDevCompanion, validateDevConfig } from '../src/index.mjs';

const fixture = fileURLToPath(new URL('./fixtures/service.mjs', import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'gf-dev-'));
mkdirSync(join(root, '.gemsforge'));
writeFileSync(join(root, '.gemsforge', 'dev-clients.local.json'), JSON.stringify({ clients: [
  { id: 'synthetic-a', label: 'Synthetic Test Client A', email: 'a@example.test', password: 'synthetic-pass-a' },
] }));

const freePort = async () => {
  const { createServer } = await import('node:net');
  return new Promise((done) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
};
const [apiPort, webPort, controlPort] = [await freePort(), await freePort(), await freePort()];
const config = validateDevConfig({
  app: 'Synthetic App',
  git: false,
  services: [
    { id: 'api', label: 'API', command: [process.execPath, fixture, String(apiPort)], port: apiPort, health: '/health' },
    { id: 'web', label: 'Web', command: [process.execPath, fixture, String(webPort)], port: webPort, origin: true },
  ],
  testClients: { loginPath: '/api/login' },
});
const logs = [];
const companion = await startDevCompanion({ root, config, controlPort, log: (line) => logs.push(line) });
after(() => companion.stop());

const base = `http://127.0.0.1:${controlPort}/__gf_dev`;
const page = `http://localhost:${webPort}`;
const call = (path, { method = 'GET', body, token = companion.token, host = `localhost:${webPort}`, origin = method === 'GET' ? undefined : page } = {}) => fetch(`${base}${path}`, {
  method,
  headers: {
    ...(token ? { 'x-gf-dev-token': token } : {}),
    ...(host ? { 'x-gf-dev-host': host } : {}),
    ...(origin ? { Origin: origin } : {}),
    ...(body ? { 'Content-Type': 'application/json' } : {}),
  },
  body: body ? JSON.stringify(body) : undefined,
});
const waitFor = async (predicate, ms = 8000) => {
  const end = Date.now() + ms;
  for (;;) {
    const status = await (await call('/status')).json();
    if (predicate(status)) return status;
    if (Date.now() > end) throw new Error(`timed out: ${JSON.stringify(status)}`);
    await new Promise((r) => setTimeout(r, 150));
  }
};

test('status reports each service with PID, port and uptime once healthy', async () => {
  const status = await waitFor((s) => s.health.state === 'ready');
  assert.equal(status.app, 'Synthetic App');
  assert.deepEqual(status.capabilities, ['health', 'services', 'processControl', 'testClients']);
  const api = status.services.find((s) => s.id === 'api');
  assert.equal(api.state, 'ready');
  assert.equal(api.port, apiPort);
  assert.ok(Number.isInteger(api.pid) && api.pid > 0);
  assert.ok(api.uptimeSeconds >= 0);
  assert.equal(status.git, null);
});

test('requests without the run token, from another origin or a rebinding host are refused', async () => {
  assert.equal((await call('/status', { token: 'wrong' })).status, 403);
  assert.equal((await call('/status', { token: null })).status, 403);
  assert.equal((await call('/status', { host: 'evil.example:5173' })).status, 403);
  assert.equal((await call('/status', { host: null })).status, 403);
  assert.equal((await call('/status', { origin: 'http://evil.example' })).status, 403);
  assert.equal((await call('/action', { method: 'POST', origin: null, body: { action: 'stop', service: 'api' } })).status, 403);
});

test('only fixed actions on configured services are accepted', async () => {
  for (const body of [
    { action: 'exec', service: 'api' },
    { action: 'stop', service: 'postgres' },
    { action: 'stop', service: 'api', command: ['rm', '-rf', '/'] },
    { action: 'stop', pid: 1 },
    { action: 'end-port-holder', service: 'api' },
    { action: 'end-port-holder', service: 'api', pid: '1' },
    { action: 'end-port-holder', service: 'postgres', pid: 1 },
    { action: 'end-port-holder', service: 'api', pid: 1, signal: 'SIGKILL' },
  ]) {
    assert.equal((await call('/action', { method: 'POST', body })).status, 400, JSON.stringify(body));
  }
  assert.equal((await call('/action', { method: 'POST', body: { action: 'fetch' } })).status, 404, 'git is off in this config');
  // A running service's own port is not a stray holder, and a PID that does not hold the port is refused.
  assert.equal((await call('/action', { method: 'POST', body: { action: 'end-port-holder', service: 'api', pid: 1 } })).status, 409);
});

test('stop, start and restart act on the owned process and report it', async () => {
  const before = (await waitFor((s) => s.health.state === 'ready')).services.find((s) => s.id === 'api');
  assert.equal((await call('/action', { method: 'POST', body: { action: 'stop', service: 'api' } })).status, 200);
  const stopped = (await waitFor((s) => s.services.find((x) => x.id === 'api').state === 'stopped')).services.find((s) => s.id === 'api');
  assert.equal(stopped.pid, null);
  assert.throws(() => process.kill(before.pid, 0), 'the old process is gone');

  assert.equal((await call('/action', { method: 'POST', body: { action: 'start', service: 'api' } })).status, 200);
  await waitFor((s) => s.services.find((x) => x.id === 'api').state === 'ready');
  assert.equal((await call('/action', { method: 'POST', body: { action: 'restart', service: 'api' } })).status, 200);
  const restarted = (await waitFor((s) => s.services.find((x) => x.id === 'api').state === 'ready')).services.find((s) => s.id === 'api');
  assert.equal(restarted.restarts, 1);
  assert.notEqual(restarted.pid, before.pid);
});

test('an unexpected exit is reported as failed', async () => {
  const api = (await waitFor((s) => s.health.state === 'ready')).services.find((s) => s.id === 'api');
  process.kill(api.pid, 'SIGKILL');
  const status = await waitFor((s) => s.health.state === 'failed');
  assert.match(status.health.detail, /API stopped unexpectedly/);
  await call('/action', { method: 'POST', body: { action: 'start', service: 'api' } });
  await waitFor((s) => s.health.state === 'ready');
});

test('test clients expose labels only, and sign-in returns only the session token', async () => {
  const listed = await (await call('/test-clients')).text();
  assert.deepEqual(JSON.parse(listed), { clients: [{ id: 'synthetic-a', label: 'Synthetic Test Client A' }] });
  assert.ok(!listed.includes('@') && !listed.includes('synthetic-pass'));
  const login = await call('/test-login', { method: 'POST', body: { clientId: 'synthetic-a' } });
  assert.deepEqual(await login.json(), { token: 'session-for-a' });
  assert.equal((await call('/test-login', { method: 'POST', body: { clientId: 'nobody' } })).status, 404);
  assert.ok(logs.every((line) => !line.includes('synthetic-pass') && !line.includes('session-for-a')), 'nothing secret is logged');
});
