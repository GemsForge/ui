// ServiceManager state races (GemsForge/ui#80).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { ServiceManager } from '../src/services.mjs';

test('an exit during a health check is not overwritten by the stale check result', async () => {
  let manager;
  const fetch = async () => {
    // The service dies while its health check is in flight.
    const { child } = manager.entries.get('api');
    const exited = new Promise((done) => child.once('exit', done));
    process.kill(child.pid, 'SIGKILL');
    await exited;
    return new Response('ok');
  };
  manager = new ServiceManager({
    services: [{ id: 'api', label: 'API', command: [process.execPath, '-e', 'setInterval(() => {}, 1000)'], cwd: '.', env: {}, port: 1, health: '/health', origin: false }],
    root: tmpdir(),
    fetch,
  });
  await manager.start('api');
  const [api] = await manager.describe();
  assert.equal(api.state, 'failed');
  assert.equal(api.pid, null);
  await manager.stopAll();
});
