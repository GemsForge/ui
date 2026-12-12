// Stray port listeners (GemsForge/ui#80): find who holds a configured port and end only that process.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { parseLsof, parseSs, parseNetstat, parseTasklist, findPortHolder, endPortHolder } from '../src/ports.mjs';
import { ServiceManager, isListening } from '../src/services.mjs';

test('parsers read lsof, ss, netstat and tasklist output', () => {
  assert.deepEqual(parseLsof('p4321\ng4300\ncnode\np99\ncvite\n'), [{ pid: 4321, name: 'node', pgid: 4300 }, { pid: 99, name: 'vite', pgid: null }]);
  assert.deepEqual(parseLsof(''), []);
  const ss = 'LISTEN 0 511 127.0.0.1:5198 0.0.0.0:* users:(("node",pid=777,fd=21))\nLISTEN 0 511 127.0.0.1:51980 0.0.0.0:* users:(("other",pid=1,fd=3))\n';
  assert.deepEqual(parseSs(ss, 5198), [{ pid: 777, name: 'node', pgid: null }]);
  const netstat = '  Proto  Local Address   Foreign Address  State       PID\n  TCP    0.0.0.0:5198    0.0.0.0:0        LISTENING   6044\n  TCP    127.0.0.1:5198  127.0.0.1:50000  ESTABLISHED 6044\n  TCP    0.0.0.0:15198   0.0.0.0:0        LISTENING   12\n';
  assert.deepEqual(parseNetstat(netstat, 5198), [6044]);
  assert.equal(parseTasklist('"node.exe","6044","Console","1","52,000 K"\r\n'), 'node.exe');
});

test('findPortHolder uses only fixed commands and falls back from lsof to ss on Linux', async () => {
  const calls = [];
  const run = async (file, args) => { calls.push([file, ...args]); return file === 'ss' ? 'LISTEN 0 5 127.0.0.1:5198 0.0.0.0:* users:(("node",pid=5,fd=1))' : null; };
  assert.deepEqual(await findPortHolder(5198, { platform: 'linux', run }), { pid: 5, name: 'node', pgid: null });
  assert.deepEqual(calls, [['lsof', '-nP', '-iTCP:5198', '-sTCP:LISTEN', '-Fpcg'], ['ss', '-ltnpH']]);
  assert.equal(await findPortHolder(70000, { platform: 'linux', run }), null);
  const win = async (file) => (file === 'netstat' ? '  TCP    0.0.0.0:5198  0.0.0.0:0  LISTENING  42' : '"python.exe","42","Console"');
  assert.deepEqual(await findPortHolder(5198, { platform: 'win32', run: win }), { pid: 42, name: 'python.exe', pgid: null });
});

test('endPortHolder sends SIGTERM, then SIGKILL only if the port still listens', async () => {
  const signals = [];
  let open = true;
  const kill = (_pid, signal) => { signals.push(signal); if (signal === 'SIGKILL') open = false; };
  assert.equal(await endPortHolder(9, 5198, { platform: 'linux', kill, listening: async () => open, graceMs: 150 }), true);
  assert.deepEqual(signals, ['SIGTERM', 'SIGKILL']);
});

async function freePort() {
  const server = createServer();
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address();
  await new Promise((done) => server.close(done));
  return port;
}

test('a stray listener on a configured port is reported and can be ended, and only by its current PID', { skip: process.platform === 'win32' }, async () => {
  const port = await freePort();
  // A "leftover dev server" the console did not start.
  const stray = spawn(process.execPath, ['-e', `require('net').createServer().listen(${port}, '127.0.0.1')`], { stdio: 'ignore' });
  for (let i = 0; i < 50 && !(await isListening(port)); i += 1) await new Promise((done) => setTimeout(done, 50));
  const manager = new ServiceManager({
    services: [{ id: 'api', label: 'API', command: [process.execPath, '-e', ''], cwd: '.', env: {}, port, health: null, origin: false }],
    root: tmpdir(),
  });
  try {
    const [api] = await manager.describe();
    assert.equal(api.state, 'stopped');
    assert.equal(api.portHolder?.pid, stray.pid);
    assert.match(api.portHolder?.name ?? '', /node/);

    const wrong = await manager.endPortHolder('api', process.pid);
    assert.equal(wrong.ok, false);
    assert.equal(wrong.status, 409);
    assert.equal(await isListening(port), true, 'a PID that does not hold the port is never signalled');

    const exited = new Promise((done) => stray.once('exit', done));
    assert.deepEqual(await manager.endPortHolder('api', stray.pid), { ok: true });
    await exited;
    const [after] = await manager.describe();
    assert.equal(after.portHolder, null);
  } finally {
    if (stray.exitCode === null) stray.kill('SIGKILL');
  }
});

test('a service the console is running is never treated as a stray holder', async () => {
  const port = await freePort();
  const manager = new ServiceManager({
    services: [{ id: 'api', label: 'API', command: [process.execPath, '-e', `require('net').createServer().listen(${port}, '127.0.0.1')`], cwd: '.', env: {}, port, health: null, origin: false }],
    root: tmpdir(),
  });
  await manager.start('api');
  try {
    for (let i = 0; i < 50 && !(await isListening(port)); i += 1) await new Promise((done) => setTimeout(done, 50));
    const [api] = await manager.describe();
    assert.equal(api.portHolder, null);
    const refused = await manager.endPortHolder('api', api.pid);
    assert.equal(refused.status, 409);
    assert.match(refused.error, /Use Stop/);
  } finally {
    await manager.stopAll();
  }
});
