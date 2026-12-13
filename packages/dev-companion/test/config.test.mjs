import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateDevConfig, validateTestClients, DevConfigError } from '../src/config.mjs';

const base = () => ({
  app: 'Synthetic App',
  services: [
    { id: 'api', label: 'API', command: ['node', 'api.mjs'], port: 5100, health: '/health' },
    { id: 'web', label: 'Web', command: ['npm', 'run', 'dev'], port: 5173, origin: true },
  ],
  testClients: { loginPath: '/api/login', count: 2 },
});

test('a minimal config gets safe defaults', () => {
  const config = validateDevConfig(base());
  assert.equal(config.controlPort, 58408);
  assert.equal(config.routePrefix, '/__gf_dev');
  assert.deepEqual(config.git.compare, ['staging', 'master']);
  assert.equal(config.testClients.service, 'api', 'login defaults to the first non-origin service with a port');
  assert.deepEqual(config.hosted.allow, ['FIT', 'STAGING']);
  assert.ok(Object.isFrozen(config) && Object.isFrozen(config.services[0]));
});

const rejects = (mutate, pattern) => {
  const raw = base();
  mutate(raw);
  assert.throws(() => validateDevConfig(raw), (error) => error instanceof DevConfigError && pattern.test(error.message));
};

test('invalid configs fail closed with a readable message', () => {
  rejects((c) => { c.extra = 1; }, /unknown field "extra"/);
  rejects((c) => { c.services[0].command = 'node api.mjs'; }, /command must be a list/);
  rejects((c) => { c.services[0].cwd = '../elsewhere'; }, /inside the repository/);
  rejects((c) => { c.services[0].cwd = '/etc'; }, /cwd/);
  rejects((c) => { c.services[1].id = 'api'; }, /unique/);
  rejects((c) => { c.services[0].origin = true; }, /Only one service/);
  rejects((c) => { c.services[0].port = 70000; }, /port number/);
  rejects((c) => { c.services[0].env = { GF_DEV_CONTROL_TOKEN: 'x' }; }, /reserved/);
  rejects((c) => { c.routePrefix = '/api'; }, /routePrefix/);
  rejects((c) => { c.git = { compare: ['../main'] }; }, /git.compare/);
  rejects((c) => { c.hosted = { allow: ['FIT', 'Production'] }; }, /production/);
  rejects((c) => { c.testClients.service = 'missing'; }, /testClients.service/);
  rejects((c) => { c.services = []; }, /1 to 8/);
});

test('git status can be turned off', () => {
  assert.equal(validateDevConfig({ ...base(), git: false }).git, null);
});

const rules = { count: 2, emailDomains: ['example.test'] };
const clients = () => ({ clients: [
  { id: 'synthetic-a', label: 'Synthetic Test Client A', email: 'a@example.test', password: 'synthetic-pass-a' },
  { id: 'synthetic-b', label: 'Synthetic Test Client B', email: 'b@example.test', password: 'synthetic-pass-b' },
] });

test('only fictional test clients pass', () => {
  assert.equal(validateTestClients(clients(), rules).length, 2);
  const bad = [
    (c) => { c.clients[0].email = 'person@gmail.com'; },
    (c) => { c.clients[0].label = 'Jordan'; },
    (c) => { c.clients[0].password = 'short'; },
    (c) => { c.clients[1].id = 'synthetic-a'; },
    (c) => { c.clients.pop(); },
    (c) => { c.clients[0].role = 'admin'; },
  ];
  for (const mutate of bad) {
    const raw = clients();
    mutate(raw);
    assert.throws(() => validateTestClients(raw, rules), DevConfigError);
  }
});

test('error messages never echo a password', () => {
  const raw = clients();
  raw.clients[0].email = 'person@gmail.com';
  try { validateTestClients(raw, rules); } catch (error) { assert.ok(!error.message.includes('synthetic-pass')); }
});
