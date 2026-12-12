import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHostedConsole, isHostedConsoleEnabled } from '../src/hosted.mjs';
import { validateDevConfig } from '../src/config.mjs';

const rawConfig = {
  app: 'Synthetic App',
  services: [{ id: 'api', label: 'API', command: ['node', 'api.mjs'], port: 5100 }],
  testClients: { loginPath: '/api/login', count: 1 },
  hosted: { envVar: 'APP_ENV', allow: ['FIT'], flagVar: 'APP_DEV_TOOLBAR', healthPath: '/health' },
};
const secret = JSON.stringify({ clients: [{ id: 'synthetic-a', label: 'Synthetic Test Client A', email: 'a@example.test', password: 'synthetic-pass-a' }] });
const fitEnv = { APP_ENV: 'FIT', APP_DEV_TOOLBAR: 'true', GF_DEV_TEST_CLIENTS_JSON: secret };

test('the hosted entry and what it imports carry no process, git or file code', () => {
  for (const file of ['../src/hosted.mjs', '../src/config.mjs']) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    for (const forbidden of [/from ['"]node:/, /require\(/, /child_process/, /process\.kill/, /\bspawn\(/, /\bexecFile\(/, /(?<!\{)\bimport\(/]) {
      assert.doesNotMatch(source, forbidden, `${file} must not match ${forbidden}`);
    }
    const imports = [...source.matchAll(/from ['"](\.[^'"]+)['"]/g)].map((m) => m[1]);
    assert.ok(imports.every((path) => path === './config.mjs'), `${file} may import only ./config.mjs`);
  }
});

test('every route is a 404 unless the environment is allowed and the flag is on, and never in production', async () => {
  const config = validateDevConfig(rawConfig);
  assert.equal(isHostedConsoleEnabled(config, fitEnv), true);
  for (const env of [{}, { ...fitEnv, APP_DEV_TOOLBAR: 'false' }, { ...fitEnv, APP_ENV: 'PRODUCTION' }, { ...fitEnv, APP_ENV: 'DEV' }]) {
    assert.equal(isHostedConsoleEnabled(config, env), false);
    const hosted = createHostedConsole({ config: rawConfig, callApi: async () => { throw new Error('must not call'); } });
    const request = new Request('https://fit.example.test/__gf_dev/status');
    assert.equal((await hosted.status({ request, env })).status, 404);
    assert.equal((await hosted.testClients({ request, env })).status, 404);
  }
});

test('status reports health and no process capabilities', async () => {
  const hosted = createHostedConsole({ config: rawConfig, callApi: async (_env, path) => new Response('', { status: path === '/health' ? 200 : 500 }) });
  const body = await (await hosted.status({ request: new Request('https://fit.example.test/x'), env: fitEnv })).json();
  assert.deepEqual(body.capabilities, ['health', 'testClients']);
  assert.equal(body.health.state, 'ready');
  assert.equal(body.services, null);
  assert.equal(body.git, null);
});

test('test clients are listed without credentials and sign-in returns only the token', async () => {
  const calls = [];
  const hosted = createHostedConsole({ config: rawConfig, callApi: async (_env, path, init) => {
    calls.push({ path, body: JSON.parse(init.body) });
    return Response.json({ token: 'session-for-a', email: 'a@example.test' });
  } });
  const listed = await (await hosted.testClients({ request: new Request('https://fit.example.test/x'), env: fitEnv })).text();
  assert.ok(!listed.includes('a@example.test') && !listed.includes('synthetic-pass-a'));
  assert.deepEqual(JSON.parse(listed), { clients: [{ id: 'synthetic-a', label: 'Synthetic Test Client A' }] });

  const login = (origin, body) => hosted.testLogin({ env: fitEnv, request: new Request('https://fit.example.test/__gf_dev/test-login', {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}) }, body: JSON.stringify(body),
  }) });
  assert.equal((await login('https://evil.example', { clientId: 'synthetic-a' })).status, 403);
  assert.equal((await login(null, { clientId: 'synthetic-a' })).status, 403);
  assert.equal((await login('https://fit.example.test', { clientId: 'synthetic-a', path: '/admin' })).status, 400);
  assert.equal((await login('https://fit.example.test', { clientId: 'nobody' })).status, 404);
  const ok = await login('https://fit.example.test', { clientId: 'synthetic-a' });
  assert.deepEqual(await ok.json(), { token: 'session-for-a' });
  assert.deepEqual(calls, [{ path: '/api/login', body: { email: 'a@example.test', password: 'synthetic-pass-a' } }]);
});

test('a missing or invalid hosted secret disables sign-in', async () => {
  const hosted = createHostedConsole({ config: rawConfig, callApi: async () => Response.json({}) });
  const response = await hosted.testClients({ request: new Request('https://fit.example.test/x'), env: { ...fitEnv, GF_DEV_TEST_CLIENTS_JSON: '{"clients":[]}' } });
  assert.equal(response.status, 503);
});
