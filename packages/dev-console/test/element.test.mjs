// <gf-dev-console> in jsdom with a scripted server (GemsForge/ui#80).
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost:5173/' });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CustomEvent', 'Option', 'sessionStorage', 'localStorage', 'Node']) {
  globalThis[key] = key === 'window' ? dom.window : dom.window[key];
}
const { defineDevConsole, formatUptime, describeDrift, driftTone, describeFetched } = await import('../src/index.js');
defineDevConsole();

const localStatus = {
  app: 'Synthetic App', environment: 'DEV',
  capabilities: ['health', 'services', 'processControl', 'git', 'testClients'],
  health: { state: 'ready', detail: 'All services are ready.' },
  services: [
    { id: 'api', label: 'API', state: 'ready', pid: 4242, port: 5100, origin: false, uptimeSeconds: 754, restarts: 1, exitCode: null },
    { id: 'web', label: 'Web', state: 'ready', pid: 4243, port: 5173, origin: true, uptimeSeconds: 760, restarts: 0, exitCode: null },
  ],
  git: { available: true, branch: 'feat/80-dev-console', dirtyFiles: 2, commit: { sha: 'abc1234', subject: 'feat: synthetic', committedAt: '2026-12-12T00:00:00Z' },
    compare: [{ ref: 'origin/staging', ahead: 3, behind: 0, known: true }, { ref: 'origin/master', ahead: 3, behind: 2, known: true }], fetchedAt: null },
};
const hostedStatus = { app: 'Synthetic App', environment: 'FIT', capabilities: ['health', 'testClients'], health: { state: 'ready', detail: 'FIT API is ready.' }, services: null, git: null };

let calls;
let status;
beforeEach(() => {
  calls = [];
  status = localStatus;
  document.body.replaceChildren();
  localStorage.clear();
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url, method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body) : undefined });
    const path = String(url).replace(/^\/__[a-z_]+/, '');
    const reply = (body, code = 200) => new Response(JSON.stringify(body), { status: code, headers: { 'Content-Type': 'application/json' } });
    if (path === '/status') return reply(status);
    if (path === '/test-clients') return reply({ clients: [{ id: 'synthetic-a', label: 'Synthetic Test Client A' }] });
    if (path === '/action') return reply({ ok: true });
    if (path === '/test-login') return reply({ token: 'session-for-a' });
    return reply({ error: 'nope' }, 404);
  };
});

const settle = () => new Promise((r) => setTimeout(r, 20));
async function mount(attrs = {}) {
  const node = document.createElement('gf-dev-console');
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  document.body.append(node);
  await settle(); await settle();
  return { node, $: (sel) => node.shadowRoot.querySelector(sel), $$: (sel) => [...node.shadowRoot.querySelectorAll(sel)] };
}

test('local mode shows services with PID, port and uptime, labelled controls, and git drift', async () => {
  const { node, $, $$ } = await mount();
  assert.equal($('aside').getAttribute('aria-label'), 'Developer console');
  assert.equal($('[data-ref="where"]').textContent, 'Synthetic App · DEV');
  assert.equal($('[data-ref="pill"]').textContent, 'Ready');
  const rows = $$('.svc');
  assert.equal(rows.length, 2);
  const cells = [...rows[0].children].map((cell) => cell.textContent);
  assert.deepEqual(cells.slice(1, 4), ['pid 4242', ':5100', 'up 12m 34s · ↻1'], 'pid, port and uptime are separate cells, so phones can line them up');
  assert.ok(cells[0].startsWith('API'));
  assert.equal(rows[0].querySelector('.sr').textContent, 'Ready. PID 4242, port 5100, uptime 12m 34s, 1 restarts.');
  assert.ok([...rows[0].querySelectorAll('.meta')].every((cell) => cell.getAttribute('aria-hidden') === 'true'));
  assert.equal(rows[1].querySelector('.svc-name').title, 'Serves this page');
  assert.ok($('button[aria-label="Restart API"]'));
  assert.equal($('button[aria-label="Start API"]'), null, 'a running service offers Stop, not Start');
  assert.equal(rows[0].querySelectorAll('button').length, 2, 'one start/stop toggle plus restart');
  assert.deepEqual($$('.drift li').map((li) => li.textContent), ['3 ahead origin/staging', '3 ahead, 2 behind origin/master']);
  assert.equal($('[data-ref="gitDirty"]').textContent, '2 uncommitted');
  assert.equal($('[data-ref="gitDirty"]').dataset.tone, 'warn', 'uncommitted work stands out');
  assert.deepEqual($$('.drift li').map((li) => li.dataset.tone), ['neutral', 'warn'], 'behind master stands out; only ahead is normal');
  assert.equal($('[data-ref="gitFetched"]').textContent, 'Never fetched');
  assert.equal($('[data-ref="gitFetched"]').dataset.tone, 'warn');
  assert.equal($('[data-ref="gitAlert"]').textContent, '3 git warnings', 'the header counts them, even when collapsed');
  assert.equal($('[data-ref="gitAlert"]').hidden, false);
  assert.equal($('[data-ref="message"]').textContent, 'All services are ready.');
  node.remove();
});

test('hosted mode renders no process controls or git', async () => {
  status = hostedStatus;
  const { node, $, $$ } = await mount();
  assert.equal($('[data-ref="services"]').hidden, true);
  assert.equal($('[data-ref="git"]').hidden, true);
  assert.equal($$('.svc').length, 0);
  assert.equal($('[data-ref="clients"]').hidden, false);
  node.remove();
});

test('a service action posts only the action and service id', async () => {
  const { node, $ } = await mount();
  $('button[aria-label="Restart API"]').click();
  await settle();
  assert.deepEqual(calls.find((c) => c.method === 'POST').body, { action: 'restart', service: 'api' });
  node.remove();
});

test('the start/stop toggle follows the service state', async () => {
  status = { ...localStatus, services: [{ ...localStatus.services[0], state: 'stopped', pid: null, uptimeSeconds: null }, localStatus.services[1]] };
  const { node, $ } = await mount();
  const power = $('button[aria-label="Start API"]');
  assert.ok(power, 'a stopped service offers Start');
  assert.equal($('button[aria-label="Restart API"]').disabled, true);
  power.click();
  await settle();
  assert.deepEqual(calls.find((c) => c.method === 'POST').body, { action: 'start', service: 'api' });
  node.remove();
});

test('stopping the service that serves the page asks first', async () => {
  const { node, $ } = await mount();
  $('button[aria-label="Stop Web"]').click();
  await settle();
  assert.ok($('dialog').open || $('dialog').hasAttribute('open'));
  assert.equal(calls.filter((c) => c.method === 'POST').length, 0);
  $('[data-ref="dialogCancel"]').click();
  await settle();
  assert.equal(calls.filter((c) => c.method === 'POST').length, 0);
  node.remove();
});

test('a stray process on a service port is named and ended only after a confirm, by its PID', async () => {
  status = { ...localStatus, services: [
    { id: 'api', label: 'API', state: 'stopped', pid: null, port: 5100, origin: false, uptimeSeconds: null, restarts: 0, exitCode: null, portHolder: { pid: 9911, name: 'node' } },
    localStatus.services[1],
  ] };
  const { node, $, $$ } = await mount();
  const cells = [...$$('.svc')[0].children].map((cell) => cell.textContent);
  assert.match(cells[0], /Port 5100 is in use by node, PID 9911, which the console did not start/);
  assert.deepEqual(cells.slice(1, 4), ['pid 9911', ':5100', 'held by node']);
  const end = $('button[aria-label="End node PID 9911, which holds port 5100"]');
  assert.equal(end.textContent, 'End process');
  assert.ok(end.classList.contains('danger'));
  assert.equal($('button[aria-label="Restart API"]').hidden, true);
  end.click();
  await settle();
  assert.equal($('[data-ref="dialogTitle"]').textContent, 'End node (PID 9911)?');
  assert.equal(calls.filter((c) => c.method === 'POST').length, 0, 'nothing is ended before the confirm');
  $('[data-ref="dialogConfirm"]').click();
  await settle(); await settle();
  assert.deepEqual(calls.filter((c) => c.method === 'POST').map((c) => c.body), [{ action: 'end-port-holder', service: 'api', pid: 9911 }]);
  node.remove();
});

test('choosing a test client fires gf-dev-session with the token only, confirming when signed in', async () => {
  const { node, $ } = await mount();
  node.isSignedIn = () => true;
  const sessions = [];
  document.addEventListener('gf-dev-session', (event) => sessions.push(event.detail));
  const select = $('select');
  assert.deepEqual([...select.options].map((o) => o.textContent), ['Choose a test client', 'Synthetic Test Client A']);
  select.value = 'synthetic-a';
  select.dispatchEvent(new dom.window.Event('change'));
  await settle();
  assert.equal(sessions.length, 0, 'waits for confirmation');
  $('[data-ref="dialogConfirm"]').click();
  await settle(); await settle();
  assert.deepEqual(calls.find((c) => c.url.endsWith('/test-login')).body, { clientId: 'synthetic-a' });
  assert.deepEqual(sessions, [{ token: 'session-for-a', client: { id: 'synthetic-a', label: 'Synthetic Test Client A' } }]);
  assert.equal(select.value, 'synthetic-a', 'the select keeps the active client');
  node.remove();
});

/** Signs in as the synthetic client through the select, as a person would, with the app signed out first. */
async function signInAsA(node, $) {
  const select = $('select');
  select.value = 'synthetic-a';
  select.dispatchEvent(new dom.window.Event('change'));
  await settle(); await settle();
}

test('the active client shows after sign-in and survives a reload, without storing the token (#141)', async () => {
  let signedIn = false;
  const first = await mount();
  first.node.isSignedIn = () => signedIn;
  first.node.addEventListener('gf-dev-session', () => { signedIn = true; });
  assert.equal(first.$('[data-ref="active"]').hidden, true, 'nothing shows before a sign-in');
  await signInAsA(first.node, first.$);
  assert.equal(first.$('[data-ref="active"]').textContent, 'Signed in as Synthetic Test Client A');
  assert.equal(first.$('[data-ref="active"]').hidden, false);
  assert.equal(first.$('select').value, 'synthetic-a');
  const stored = Object.keys(localStorage).map((key) => localStorage.getItem(key)).join(' ');
  assert.ok(!stored.includes('session-for-a'), 'the token is never stored');
  first.node.remove();

  const second = await mount();
  second.node.isSignedIn = () => signedIn;
  await settle();
  assert.equal(second.$('[data-ref="active"]').textContent, 'Signed in as Synthetic Test Client A', 'a reload keeps it');
  assert.equal(second.$('select').value, 'synthetic-a');
  second.node.remove();
});

test('signing out clears the active client (#141)', async () => {
  let signedIn = false;
  const { node, $ } = await mount();
  node.isSignedIn = () => signedIn;
  node.addEventListener('gf-dev-session', () => { signedIn = true; });
  await signInAsA(node, $);
  assert.equal($('[data-ref="active"]').hidden, false);
  signedIn = false;
  await node.refresh();
  assert.equal($('[data-ref="active"]').hidden, true);
  assert.equal($('[data-ref="active"]').textContent, '');
  assert.equal($('select').value, '');
  assert.equal(localStorage.length, 0, 'forgotten, so a reload shows nothing');
  node.remove();
});

test('a failed or cancelled switch keeps the previous active client (#141)', async () => {
  let signedIn = false;
  const { node, $ } = await mount();
  node.isSignedIn = () => signedIn;
  node.addEventListener('gf-dev-session', () => { signedIn = true; });
  await signInAsA(node, $);
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => String(url).endsWith('/test-login')
    ? new Response(JSON.stringify({ error: 'Synthetic sign-in failed.' }), { status: 500 }) : original(url, init);
  await signInAsA(node, $);
  $('[data-ref="dialogConfirm"]').click();
  await settle(); await settle();
  assert.equal($('[data-ref="active"]').textContent, 'Signed in as Synthetic Test Client A', 'kept after a failure');
  await signInAsA(node, $);
  $('[data-ref="dialogCancel"]').click();
  await settle();
  assert.equal($('select').value, 'synthetic-a', 'kept after a cancel');
  assert.equal($('[data-ref="active"]').hidden, false);
  node.remove();
});

test('a remembered client the server no longer lists is dropped (#141)', async () => {
  localStorage.setItem('gf-dev-console:active-client:/__gf_dev', JSON.stringify({ id: 'retired', label: 'Retired Client' }));
  const { node, $ } = await mount();
  assert.equal($('[data-ref="active"]').hidden, true);
  assert.equal(localStorage.length, 0);
  node.remove();
});

test('an unreachable companion is announced as an alert', async () => {
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  const { node, $ } = await mount({ prefix: '/__aura_dev' });
  assert.equal($('[data-ref="pill"]').textContent, 'Offline');
  assert.equal($('[data-ref="message"]').getAttribute('role'), 'alert');
  node.remove();
});

test('the prefix attribute selects the app route', async () => {
  const { node } = await mount({ prefix: '/__aura_dev' });
  assert.ok(calls.length > 0 && calls.every((c) => c.url.startsWith('/__aura_dev/')));
  node.remove();
});

test('collapse is a labelled toggle', async () => {
  const { node, $ } = await mount();
  const toggle = $('.toggle');
  toggle.click();
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal($('[data-ref="body"]').hidden, true);
  toggle.click();
  node.remove();
});

test('a hidden chip stays hidden (chips set their own display)', async () => {
  const { node, $ } = await mount();
  assert.match($('style').textContent, /\.chip\[hidden\] \{ display: none; \}/);
  node.remove();
});

test('git attention rules', () => {
  assert.equal(driftTone({ ahead: null, behind: null, known: false }), 'warn');
  assert.equal(driftTone({ ahead: 0, behind: 1, known: true }), 'warn');
  assert.equal(driftTone({ ahead: 2, behind: 0, known: true }), 'neutral');
  assert.equal(driftTone({ ahead: 0, behind: 0, known: true }), 'ok');
  const now = Date.parse('2026-12-12T12:00:00Z');
  assert.deepEqual(describeFetched('2026-12-12T11:30:00Z', now), { text: 'Fetched 30m ago', tone: 'neutral' });
  assert.deepEqual(describeFetched('2026-12-10T12:00:00Z', now), { text: 'Fetched 2d ago', tone: 'warn' });
});

test('formatting helpers', () => {
  assert.equal(formatUptime(null), '—');
  assert.equal(formatUptime(45), '45s');
  assert.equal(formatUptime(3725), '1h 02m');
  assert.equal(describeDrift({ ref: 'origin/staging', ahead: 0, behind: 0, known: true }), 'Up to date with origin/staging');
  assert.equal(describeDrift({ ref: 'origin/master', ahead: null, behind: null, known: false }), 'origin/master: not fetched');
});
