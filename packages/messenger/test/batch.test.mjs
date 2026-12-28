// Several conversations at once, and Undo (GemsForge/ui#210), over an in-memory store and mailbox.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMessenger } from '../dist/server.js';
import { createMemoryMailbox, createMemoryStore } from '../dist/testing.js';

const SITE = 'https://studio.example.com';
const [ADA, GRACE, LIN] = ['email:ada@example.com', 'email:grace@example.com', 'phone:5550100123'];

function setup({ features, store = createMemoryStore(), change, ...over } = {}) {
  const { mailbox: real, owner } = createMemoryMailbox();
  const mailbox = { ...real, ...change?.(real) };
  const errors = [];
  const messenger = createMessenger({ store, mailbox, signIn: () => 'allowed', onError: (e) => errors.push(e), features: { batch: true, trash: true, labels: true, ...features }, ...over });
  const call = async (method, path, body) => {
    const response = await messenger.handle(new Request(`${SITE}/api/messenger${path}`, { method, headers: { origin: SITE }, body: body && JSON.stringify(body) }));
    return { status: response.status, body: await response.json() };
  };
  const batch = async (body) => (await call('POST', '/batch', body)).body;
  const undo = async (list) => (await call('POST', '/batch/undo', { undo: list })).body;
  const rows = async (search = '') => Object.fromEntries((await call('GET', `/conversations${search}`)).body.conversations.map((row) => [row.key, row]));
  const statuses = async () => Object.fromEntries(Object.entries(await rows()).map(([key, row]) => [key, row.status]));
  const form = (email, more = {}) => messenger.receive({ name: 'Someone Example', email, topic: 'Question', text: 'Hello', channel: 'form', at: '2026-01-05T09:00:00Z', ...more });
  return { store, owner, messenger, errors, call, batch, undo, rows, statuses, form };
}
const three = async (s) => { await s.form('ada@example.com'); await s.form('grace@example.com'); await s.form(null, { phone: '(555) 010-0123' }); };
const history = async (s, key) => (await s.call('GET', `/conversations/${encodeURIComponent(key)}`)).body.timeline.filter((item) => item.kind === 'status').map((item) => item.text);

test('closes several at once, and one Undo gives each message its own status back', async () => {
  const s = setup();
  await three(s);
  await s.call('PATCH', `/conversations/${encodeURIComponent(ADA)}/status`, { status: 'replied' });
  await s.form('ada@example.com', { at: '2026-01-06T09:00:00Z' });
  await s.call('POST', `/conversations/${encodeURIComponent(GRACE)}/open`, {});
  const before = await s.store.listMessages({ trashed: false, limit: 9 });
  const { done, failed, undo } = await s.batch({ keys: [ADA, GRACE, LIN, ADA], status: 'closed' });
  assert.deepEqual([done.sort(), failed], [[ADA, GRACE, LIN], []]);
  assert.deepEqual(await s.statuses(), { [ADA]: 'closed', [GRACE]: 'closed', [LIN]: 'closed' });
  assert.deepEqual((await s.undo(undo)).failed, []);
  assert.deepEqual(await s.store.listMessages({ trashed: false, limit: 9 }), before);
  assert.deepEqual((await history(s, GRACE)).slice(-2), ['Needs reply → Closed (set by you)', 'Closed → Needs reply (undone)']);
});

test('moves several to the trash, and Undo brings back only what that moved', async () => {
  const s = setup();
  await three(s);
  const { body } = await s.call('GET', `/conversations/${encodeURIComponent(ADA)}`);
  await s.form('ada@example.com', { at: '2026-01-06T09:00:00Z' });
  await s.call('POST', `/conversations/${encodeURIComponent(ADA)}/messages/${body.timeline[0].id}/trash`, {});
  await new Promise((resolve) => setTimeout(resolve, 5));
  const { undo } = await s.batch({ keys: [ADA, GRACE], trash: true });
  assert.deepEqual(Object.keys(await s.rows()), [LIN]);
  await s.undo(undo);
  assert.deepEqual(Object.keys(await s.rows()).sort(), [ADA, GRACE, LIN]);
  assert.equal((await s.rows())[ADA].messageCount, 1, 'the one deleted earlier stays in the trash');
});

test('labels several with one request to the mailbox, and Undo leaves the labels they already had', async () => {
  const asked = [];
  const s = setup({ change: (box) => ({ changeLabels: (refs, change) => { asked.push([refs, change]); return box.changeLabels(refs, change); } }) });
  const [invoices, family] = [await s.owner.addLabel('Invoices'), await s.owner.addLabel('Family')];
  const [first, second] = [await s.owner.receive({ labels: [invoices.id] }), await s.owner.receive({ at: '2026-01-06T09:00:00.000Z' })];
  const grace = await s.owner.receive({ email: 'grace@example.com', labels: [family.id] });
  await s.messenger.sync();
  await s.form(null, { phone: '(555) 010-0123' });
  const { done, undo } = await s.batch({ keys: [ADA, GRACE, LIN], labels: { add: [invoices.id], remove: [family.id] } });
  assert.deepEqual([done.sort(), asked.length], [[ADA, GRACE, LIN], 1]);
  for (const row of Object.values(await s.rows())) assert.deepEqual(row.labels, [invoices.id]);
  assert.deepEqual((await s.undo(undo)).failed, []);
  assert.deepEqual([await s.owner.labelsOf(first), await s.owner.labelsOf(second), await s.owner.labelsOf(grace)], [[invoices.id], [], [family.id]]);
  const rows = await s.rows();
  assert.deepEqual([rows[ADA].labels, rows[GRACE].labels, rows[LIN].labels], [[invoices.id], [family.id], []]);
});

test('a batch that fails for some says which, and changes and undoes only the others', async () => {
  const store = createMemoryStore();
  const { setStatus } = store;
  let broken = '';
  store.setStatus = async (ids, status) => { if (ids.includes(broken)) throw new Error('database down'); return setStatus(ids, status); };
  const s = setup({ store });
  await three(s);
  broken = (await store.findMessages({ by: 'email', value: 'grace@example.com' }, { trashed: false }))[0].id;
  const { done, failed, undo } = await s.batch({ keys: [ADA, GRACE, 'email:gone@example.com', 'nonsense', LIN], status: 'closed' });
  assert.deepEqual(done.sort(), [ADA, LIN]);
  assert.deepEqual(failed.sort((a, b) => (a.key < b.key ? -1 : 1)), [
    { key: 'email:gone@example.com', error: 'That conversation no longer exists.' },
    { key: GRACE, error: 'Something went wrong. Please try again.' },
    { key: 'nonsense', error: 'That conversation no longer exists.' },
  ]);
  assert.equal(s.errors.length, 1);
  assert.deepEqual(undo.map(({ key }) => key).sort(), [ADA, LIN]);
  assert.equal((await s.statuses())[GRACE], 'new');
});

test('labels that worked for some in the mailbox are done for them, and failed for the rest', async () => {
  const s = setup({ change: (box) => ({ changeLabels: async (refs, change) => { await box.changeLabels(refs.slice(0, 1), change); throw new Error('timeout'); } }) });
  const label = await s.owner.addLabel('Invoices');
  await s.owner.receive();
  await s.owner.receive({ email: 'grace@example.com' });
  await s.messenger.sync();
  await s.form(null, { phone: '(555) 010-0123' });
  const { done, failed } = await s.batch({ keys: [ADA, GRACE, LIN], labels: { add: [label.id] } });
  assert.deepEqual([done.sort(), failed], [[ADA, LIN], [{ key: GRACE, error: 'The label wasn’t changed. Please try again.' }]]);
  const rows = await s.rows();
  assert.deepEqual([rows[ADA].labels, rows[GRACE].labels, rows[LIN].labels], [[label.id], [], [label.id]]);
});

test('without the email connection only people with email in the mailbox fail', async () => {
  let connected = true;
  const s = setup({ emailConnected: () => connected });
  const label = await s.owner.addLabel('Invoices');
  await s.owner.receive();
  await s.messenger.sync();
  await s.form('grace@example.com');
  connected = false;
  const { done, failed } = await s.batch({ keys: [ADA, GRACE], labels: { add: [label.id] } });
  assert.deepEqual([done, failed.map(({ key }) => key)], [[GRACE], [ADA]]);
  assert.match(failed[0].error, /isn’t connected/);
});

test('Undo leaves what changed since then, and says so', async () => {
  const s = setup();
  await three(s);
  const { undo } = await s.batch({ keys: [ADA, GRACE], status: 'closed' });
  await s.form('ada@example.com', { at: '2026-01-07T09:00:00Z' });
  await s.call('PATCH', `/conversations/${encodeURIComponent(GRACE)}/status`, { status: 'replied' });
  assert.deepEqual(await s.undo(undo), { done: [ADA], failed: [{ key: GRACE, error: 'It has changed since then.' }], undo: [] });
  assert.deepEqual([(await s.statuses())[GRACE], (await s.rows())[ADA].newCount], ['replied', 2]);
});

test('Undo touches only messages of the person it names', async () => {
  const s = setup();
  await three(s);
  await s.batch({ keys: [ADA, GRACE], status: 'closed' });
  const [{ id }] = await s.store.findMessages({ by: 'email', value: 'grace@example.com' }, { trashed: false });
  assert.equal((await s.undo([{ key: ADA, status: { to: 'closed', from: { new: [id] } } }])).failed.length, 1);
  assert.equal((await s.statuses())[GRACE], 'closed');
});

test('what is already as asked is done, with nothing to undo', async () => {
  const s = setup();
  await three(s);
  await s.batch({ keys: [ADA], status: 'closed' });
  assert.deepEqual(await s.batch({ keys: [ADA], status: 'closed' }), { done: [ADA], failed: [], undo: [] });
  assert.equal((await history(s, ADA)).length, 1);
});

test('a history line that could not be saved does not call the change failed', async () => {
  const store = createMemoryStore();
  store.insertEvent = async () => { throw new Error('no history'); };
  const s = setup({ store });
  await three(s);
  const { done, undo } = await s.batch({ keys: [ADA], status: 'closed' });
  assert.deepEqual([done, undo.length, (await s.statuses())[ADA]], [[ADA], 1, 'closed']);
});

test('a batch that makes no sense is refused, and so is a feature that is off', async () => {
  const s = setup({ features: { spam: false } });
  await three(s);
  const many = Array.from({ length: 51 }, (_, i) => `email:p${i}@example.com`);
  const wrong = [{}, { keys: [] , trash: true }, { keys: [1], trash: true }, { keys: [ADA] }, { keys: [ADA], trash: true, status: 'closed' }, { keys: [ADA], trash: false }, { keys: [ADA], status: 'gone' }, { keys: many, status: 'closed' }, { keys: [ADA], labels: null }, { keys: [ADA], labels: { add: [] } }];
  for (const body of wrong) assert.equal((await s.call('POST', '/batch', body)).status, 422, JSON.stringify(body).slice(0, 80));
  assert.equal((await s.call('POST', '/batch', { keys: [ADA], status: 'spam' })).status, 403);
  const undone = [undefined, [], [{}], [{ key: ADA }], [{ key: ADA, at: 5 }], [{ key: ADA, at: 'x', labels: [] }], [{ key: ADA, status: { to: 'closed', from: { gone: [] } } }], [{ key: ADA, status: { to: 'closed', from: { new: 'x' } } }], [{ key: ADA, labels: [{ ids: ['1'], add: [] }] }]];
  for (const undo of undone) assert.equal((await s.call('POST', '/batch/undo', { undo })).status, 422, JSON.stringify(undo));
  const off = setup({ features: { batch: false } });
  for (const path of ['/batch', '/batch/undo']) assert.equal((await off.call('POST', path, { keys: [ADA], trash: true })).status, 403);
  const noTrash = setup({ features: { trash: false, labels: false } });
  await three(noTrash);
  assert.equal((await noTrash.call('POST', '/batch', { keys: [ADA], trash: true })).status, 403);
  assert.equal((await noTrash.call('POST', '/batch', { keys: [ADA], labels: { add: ['x'] } })).status, 403);
  assert.equal((await noTrash.call('POST', '/batch/undo', { undo: [{ key: ADA, at: '2026-01-05T09:00:00.000Z' }] })).status, 403);
  assert.deepEqual(Object.keys(await s.rows()).length, 3);
});
