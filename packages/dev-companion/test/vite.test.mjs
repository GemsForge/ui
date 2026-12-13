import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { gemsforgeDevProxy } from '../src/vite.mjs';

test('nothing is proxied outside gf-dev', () => {
  assert.deepEqual(gemsforgeDevProxy({ env: {} }), {});
  assert.deepEqual(gemsforgeDevProxy({ env: { GF_DEV_CONTROL_PORT: '58408', GF_DEV_CONTROL_TOKEN: 't', GF_DEV_PREFIX: '/api' } }), {});
});

test('the proxy adds the run token and the page host on the server side', () => {
  const proxy = gemsforgeDevProxy({ env: { GF_DEV_CONTROL_PORT: '58408', GF_DEV_CONTROL_TOKEN: 'run-token', GF_DEV_PREFIX: '/__gf_dev' } });
  const entry = proxy['/__gf_dev'];
  assert.equal(entry.target, 'http://127.0.0.1:58408');
  const emitter = new EventEmitter();
  entry.configure(emitter);
  const headers = {};
  emitter.emit('proxyReq', { setHeader: (name, value) => { headers[name] = value; } }, { headers: { host: 'localhost:5173', 'x-gf-dev-token': 'forged' } });
  assert.deepEqual(headers, { 'x-gf-dev-token': 'run-token', 'x-gf-dev-host': 'localhost:5173' });
});
