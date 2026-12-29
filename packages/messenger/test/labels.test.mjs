// The owner's inbox and its labels (GemsForge/ui#209), over an in-memory store and mailbox.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMessenger } from '../dist/server.js';
import { senderName, showsEmail } from '../dist/index.js';
import { createMemoryMailbox, createMemoryStore } from '../dist/testing.js';

const SITE = 'https://studio.example.com';
const ADA = '/conversations/email%3Aada%40example.com';

function setup({ features, settings, pageSize, change, store = createMemoryStore(), ...over } = {}) {
  const { mailbox: real, owner } = createMemoryMailbox({ pageSize });
  const mailbox = { ...real, ...change?.(real) };
  const [errors, mail] = [[], []];
  const messenger = createMessenger({
    store, mailbox, signIn: () => 'allowed', onError: (e) => errors.push(e), autoRepliesOn: () => true,
    features: { labels: true, trash: true, replies: true, autoReplies: true, ...features }, settings: { pickedLabel: 'Messenger', ...settings },
    outgoing: { async send(email) { mail.push(email); return { sourceRef: `sent:${mail.length}`, threadRef: email.threadRef }; } }, ...over,
  });
  const call = async (method, path, body) => {
    const response = await messenger.handle(new Request(`${SITE}/api/messenger${path}`, { method, headers: { origin: SITE }, body: body && JSON.stringify(body) }));
    return { status: response.status, body: await response.json() };
  };
  const list = async (search = '') => (await call('GET', `/conversations${search}`)).body;
  const labelsOf = async (key = 'email:ada@example.com') => {
    const { conversations, labels } = await list();
    return conversations.find((row) => row.key === key)?.labels.map((id) => labels.find((label) => label.id === id)?.name).sort();
  };
  const form = (more = {}) => messenger.receive({ name: 'Ada Example', email: 'ada@example.com', topic: 'Question', text: 'Hello', channel: 'form', at: '2026-01-04T09:00:00Z', ...more });
  return { store, owner, mailbox, messenger, errors, mail, call, list, labelsOf, form };
}

test('inbox email shows without a label, and the noise does not', async () => {
  const s = setup();
  await s.owner.receive();
  for (const category of ['promotions', 'social', 'updates']) await s.owner.receive({ category, email: `${category}@example.com` });
  await s.owner.receive({ place: 'archive', email: 'archived@example.com' });
  await s.owner.receive({ place: 'gone', email: 'spam@example.com' });
  assert.deepEqual(await s.messenger.sync(), { received: 1, sent: 0 });
  assert.deepEqual((await s.list()).conversations.map((row) => [row.key, row.status]), [['email:ada@example.com', 'new']]);
  assert.deepEqual(await s.messenger.sync(), { received: 0, sent: 0 }, 'and only once');
});

test('email the owner picked shows in any category, also when it is picked later', async () => {
  const s = setup();
  const picked = await s.owner.addLabel('Messenger');
  await s.owner.receive({ category: 'updates', labels: [picked.id] });
  const later = await s.owner.receive({ category: 'promotions', email: 'grace@example.com' });
  assert.equal((await s.messenger.sync()).received, 1);
  await s.owner.changeLabels(later, { add: [picked.id] });
  assert.equal((await s.messenger.sync()).received, 1);
  await s.owner.changeLabels(later, { remove: [picked.id] });
  await s.messenger.sync();
  assert.deepEqual([(await s.list()).conversations.length, await s.labelsOf('email:grace@example.com')], [2, []], 'it stays, without the label');
  assert.equal(showsEmail({ place: 'inbox', labels: [] }, undefined), true);
});

test('a label goes both ways', async () => {
  const s = setup();
  const [invoices, ref] = [await s.owner.addLabel('Invoices'), await s.owner.receive()];
  await s.messenger.sync();
  assert.deepEqual((await s.list()).labels, [invoices]);
  const { body: { label } } = await s.call('POST', '/labels', { name: ' Family ' });
  assert.equal(label.name, 'Family');
  const answer = await s.call('PATCH', `${ADA}/labels`, { add: [label.id] });
  assert.deepEqual([answer.status, answer.body.conversation.labels, await s.owner.labelsOf(ref)], [200, [label.id], [label.id]]);
  await s.owner.changeLabels(ref, { add: [invoices.id], remove: [label.id] });
  await s.messenger.sync();
  assert.deepEqual(await s.labelsOf(), ['Invoices']);
  await s.call('PATCH', `${ADA}/labels`, { remove: [invoices.id] });
  assert.deepEqual([await s.labelsOf(), await s.owner.labelsOf(ref)], [[], []]);
});

test('a contact-form message carries the same labels, and the mailbox is left alone', async () => {
  const s = setup({ change: (box) => ({ changeLabels: () => assert.fail('nothing to change there'), readLabels: box.readLabels }) });
  const label = await s.owner.addLabel('Invoices');
  await s.form({ sourceRef: 'form:1' });
  await s.messenger.sync();
  assert.equal((await s.call('PATCH', `${ADA}/labels`, { add: [label.id] })).status, 200);
  await s.messenger.sync();
  assert.deepEqual(await s.labelsOf(), ['Invoices']);
  assert.equal((await s.list(`?label=${label.id}`)).conversations.length, 1);
  assert.equal((await s.list('?label=label:none')).conversations.length, 0);
});

test('a label is on the whole conversation, with what is in the trash', async () => {
  const s = setup();
  const [label, first, second] = [await s.owner.addLabel('Invoices'), await s.owner.receive(), await s.owner.receive({ at: '2026-01-06T09:00:00.000Z' })];
  await s.messenger.sync();
  const { body: { timeline } } = await s.call('GET', ADA);
  await s.call('POST', `${ADA}/messages/${timeline[0].id}/trash`, {});
  await s.call('PATCH', `${ADA}/labels`, { add: [label.id] });
  assert.deepEqual([await s.owner.labelsOf(first), await s.owner.labelsOf(second)], [[label.id], [label.id]]);
  await s.call('PATCH', `${ADA}/labels`, { remove: [label.id] });
  await s.call('POST', `${ADA}/restore`, {});
  assert.deepEqual(await s.labelsOf(), []);
});

test('a new name and a deleted label follow, on every kind of message', async () => {
  const s = setup();
  const label = await s.owner.addLabel('Invoices');
  await s.owner.receive({ labels: [label.id] });
  await s.form({ email: 'grace@example.com' });
  await s.messenger.sync();
  await s.call('PATCH', '/conversations/email%3Agrace%40example.com/labels', { add: [label.id] });
  await s.owner.renameLabel(label.id, 'Bills');
  await s.messenger.sync();
  assert.deepEqual([await s.labelsOf(), await s.labelsOf('email:grace@example.com')], [['Bills'], ['Bills']]);
  await s.owner.deleteLabel(label.id);
  await s.messenger.sync();
  assert.deepEqual([(await s.list()).labels, await s.labelsOf(), await s.labelsOf('email:grace@example.com')], [[], [], []]);
});

test('changes on both sides at once are kept, and a stale sync puts itself right', async () => {
  const s = setup();
  const [invoices, family, ref] = [await s.owner.addLabel('Invoices'), await s.owner.addLabel('Family'), await s.owner.receive()];
  await s.messenger.sync();
  await s.owner.changeLabels(ref, { add: [family.id] });
  await s.call('PATCH', `${ADA}/labels`, { add: [invoices.id] });
  await s.messenger.sync();
  assert.deepEqual(await s.labelsOf(), ['Family', 'Invoices']);
  // The owner takes a label off in the messenger while a sync that read it earlier is still storing.
  await s.owner.changeLabels(ref, { add: [] });
  const { changes } = s.mailbox;
  s.mailbox.changes = async (since) => { const page = await changes(since); await s.call('PATCH', `${ADA}/labels`, { remove: [family.id] }); return page; };
  await s.messenger.sync();
  s.mailbox.changes = changes;
  await s.messenger.sync();
  assert.deepEqual([await s.labelsOf(), await s.owner.labelsOf(ref)], [['Invoices'], [invoices.id]]);
});

test('a failed change is refused, shows nothing as done, and works when it is sent again', async () => {
  const s = setup();
  const [label, ref] = [await s.owner.addLabel('Invoices'), await s.owner.receive()];
  await s.messenger.sync();
  await s.owner.goDown(true);
  const failed = await s.call('PATCH', `${ADA}/labels`, { add: [label.id] });
  assert.deepEqual([failed.status, failed.body.error, await s.labelsOf()], [502, 'The label wasn’t changed. Please try again.', []]);
  assert.equal((await s.call('POST', '/labels', { name: 'Family' })).status, 502);
  assert.ok(s.errors.length);
  await s.owner.goDown(false);
  assert.equal((await s.call('PATCH', `${ADA}/labels`, { add: [label.id] })).status, 200);
  assert.deepEqual([await s.labelsOf(), await s.owner.labelsOf(ref)], [['Invoices'], [label.id]]);
});

test('after a failure the messenger shows what the mailbox really holds', async () => {
  let mode = '';
  const s = setup({ change: (box) => ({ changeLabels: async (refs, change) => { if (mode) await box.changeLabels(mode === 'half' ? refs.slice(0, 1) : refs, change); throw new Error('timeout'); } }) });
  const [label, extra, first, second] = [await s.owner.addLabel('Invoices'), await s.owner.addLabel('Family'), await s.owner.receive(), await s.owner.receive()];
  await s.messenger.sync();
  mode = 'half';
  assert.equal((await s.call('PATCH', `${ADA}/labels`, { add: [label.id] })).status, 502);
  assert.deepEqual([await s.labelsOf(), await s.owner.labelsOf(first), await s.owner.labelsOf(second)], [['Invoices'], [label.id], []], 'it did change one');
  mode = 'all';
  await s.owner.changeLabels(second, { add: [extra.id] });
  assert.equal((await s.call('PATCH', `${ADA}/labels`, { add: [label.id] })).status, 200, 'it worked after all');
  assert.deepEqual(await s.labelsOf(), ['Family', 'Invoices'], 'with what the owner added there meanwhile');
});

test('a label that is gone says so', async () => {
  const s = setup();
  const label = await s.owner.addLabel('Invoices');
  await s.owner.receive();
  await s.messenger.sync();
  await s.owner.deleteLabel(label.id);
  const answer = await s.call('PATCH', `${ADA}/labels`, { add: [label.id] });
  assert.deepEqual([answer.status, answer.body.error, (await s.list()).labels], [404, 'That label no longer exists.', []]);
});

test('an email that left the mailbox can still be labeled here', async () => {
  const s = setup();
  const [label, ref] = [await s.owner.addLabel('Invoices'), await s.owner.receive()];
  await s.messenger.sync();
  await s.owner.deleteEmail(ref);
  assert.equal((await s.call('PATCH', `${ADA}/labels`, { add: [label.id] })).status, 200);
  assert.deepEqual(await s.labelsOf(), ['Invoices']);
});

test('a sync that fails halfway does the same part again', async () => {
  const s = setup({ pageSize: 1 });
  const label = await s.owner.addLabel('Invoices');
  await s.owner.receive({ labels: [label.id] });
  await s.owner.receive({ email: 'grace@example.com' });
  const { changeLabels } = s.store.labels;
  s.store.labels.changeLabels = async () => { throw new Error('database down'); };
  await assert.rejects(s.messenger.sync(), /database down/);
  s.store.labels.changeLabels = changeLabels;
  assert.deepEqual(await s.messenger.sync(), { received: 1, sent: 0 });
  assert.deepEqual([await s.labelsOf(), (await s.list()).conversations.length], [['Invoices'], 2]);
});

test('after a gap, every email in the list is looked up again', async () => {
  const s = setup();
  const [label, ref] = [await s.owner.addLabel('Invoices'), await s.owner.receive()];
  await s.messenger.sync();
  await s.owner.changeLabels(ref, { add: [label.id] });
  await s.owner.forgetChanges();
  // Further back than the mailbox starts again from.
  const { changes } = s.mailbox;
  s.mailbox.changes = async (since) => ({ ...(await changes(since)), emails: [] });
  await s.messenger.sync();
  assert.deepEqual(await s.labelsOf(), ['Invoices']);
});

test('a label made while a sync runs is not lost', async () => {
  const s = setup();
  const ref = await s.owner.receive();
  const { changes } = s.mailbox;
  s.mailbox.changes = async (since) => { const label = await s.owner.addLabel('Invoices'); await s.owner.changeLabels(ref, { add: [label.id] }); s.mailbox.changes = changes; return changes(since); };
  await s.messenger.sync();
  assert.deepEqual(await s.labelsOf(), ['Invoices']);
});

test('a cursor that never moves does not loop forever', async () => {
  const s = setup({ change: () => ({ changes: async () => ({ emails: [], sent: [], cursor: 'same', more: true }) }) });
  await assert.rejects(s.messenger.sync(), /cursor didn’t move/);
});

test('email the owner sent marks the conversation Replied', async () => {
  const s = setup({ change: () => ({ changes: async () => ({ emails: [], sent: [{ to: 'ada@example.com', subject: 'Re: Question', text: 'Yes.', at: '2026-01-05T10:00:00Z', sourceRef: 'mail:sent', threadRef: 'thread:1' }], cursor: '1' }) }) });
  await s.form();
  assert.deepEqual(await s.messenger.sync(), { received: 0, sent: 1 });
  assert.equal((await s.list()).conversations[0].status, 'replied');
});

test('an automatic reply never answers email that shows only because the inbox is connected', async () => {
  const s = setup();
  const picked = await s.owner.addLabel('Messenger');
  const ref = await s.owner.receive();
  await s.messenger.sync();
  const answer = () => s.messenger.autoReply({ to: 'ada@example.com', text: 'Got it.' });
  assert.equal(await answer(), false);
  await s.owner.changeLabels(ref, { add: [picked.id] });
  await s.messenger.sync();
  assert.equal(await answer(), true, 'the owner picked this one');
  assert.equal(s.mail.length, 1);
});

test('an automatic reply to a form message stays out of a private thread', async () => {
  const s = setup();
  await s.owner.receive({ topic: 'Dinner', threadRef: 'thread:private' });
  await s.messenger.sync();
  await s.form({ topic: 'Quote', at: '2026-01-06T09:00:00Z' });
  assert.equal(await s.messenger.autoReply({ to: 'ada@example.com', text: 'Got it.' }), true);
  assert.deepEqual(s.mail.map(({ subject, threadRef }) => [subject, threadRef]), [['Re: Quote', null]]);
});

test('without a mailbox, automatic replies to email work as before', async () => {
  const s = setup({ mailbox: undefined, features: { labels: false } });
  await s.form({ threadRef: 'thread:1', sourceRef: 'mail:1' });
  assert.equal(await s.messenger.autoReply({ to: 'ada@example.com', text: 'Got it.' }), true);
});

test('switched off, labels are refused, and email still arrives', async () => {
  const s = setup({ features: { labels: false }, change: () => ({ changeLabels: () => assert.fail('never'), createLabel: () => assert.fail('never') }) });
  const label = await s.owner.addLabel('Invoices');
  const ref = await s.owner.receive({ labels: [label.id] });
  await s.messenger.sync();
  for (const [method, path, body] of [['PATCH', `${ADA}/labels`, { remove: [label.id] }], ['POST', '/labels', { name: 'x' }], ['GET', '/conversations?label=x']]) assert.equal((await s.call(method, path, body)).status, 403, path);
  const { conversations, labels } = await s.list();
  assert.deepEqual([conversations.length, labels, await s.owner.labelsOf(ref)], [1, [], [label.id]]);
});

test('the messenger changes nothing in the mailbox but labels, and only when asked', async () => {
  const touched = [];
  const s = setup({ change: (box) => Object.fromEntries(Object.entries(box).map(([name, work]) => [name, (...args) => { touched.push(name); return work(...args); }])) });
  await s.owner.receive();
  await s.messenger.sync();
  const { body: { timeline } } = await s.call('GET', ADA);
  await s.call('POST', `${ADA}/open`, {});
  await s.call('PATCH', `${ADA}/status`, { status: 'closed' });
  await s.call('POST', `${ADA}/messages/${timeline[0].id}/trash`, {});
  await s.call('DELETE', '/trash');
  await s.messenger.sync();
  assert.deepEqual([...new Set(touched)].sort(), ['answers', 'changes', 'listLabels']);
  assert.equal((await s.list()).conversations.length, 0, 'and what was deleted here does not come back');
});

test('a wrong request is refused', async () => {
  const s = setup();
  const label = await s.owner.addLabel('Invoices');
  await s.owner.receive();
  await s.messenger.sync();
  for (const [body, status] of [[{}, 422], [{ add: 'x' }, 422], [{ add: [1] }, 422], [{ add: [label.id], remove: [label.id] }, 422], [{ add: ['label:none'] }, 404]]) assert.equal((await s.call('PATCH', `${ADA}/labels`, body)).status, status, JSON.stringify(body));
  for (const name of ['', ' ', 'x'.repeat(101), 5]) assert.equal((await s.call('POST', '/labels', { name })).status, 422);
  assert.deepEqual((await s.call('POST', '/labels', { name: 'INVOICES' })).body.label, label, 'the one that is there');
  assert.equal((await s.call('PATCH', '/conversations/email%3Anobody%40example.com/labels', { add: [label.id] })).status, 404);
});

test('while email is not connected nothing changes', async () => {
  let connected = true;
  const s = setup({ emailConnected: () => connected });
  const [label, ref] = [await s.owner.addLabel('Invoices'), await s.owner.receive()];
  await s.messenger.sync();
  connected = false;
  assert.equal((await s.call('PATCH', `${ADA}/labels`, { add: [label.id] })).status, 409);
  assert.equal((await s.call('POST', '/labels', { name: 'Family' })).status, 409);
  assert.deepEqual([await s.labelsOf(), await s.owner.labelsOf(ref)], [[], []]);
});

test('a sender cannot pass for another address', async () => {
  assert.equal(senderName('Ada Example', 'ada@example.com'), 'Ada Example');
  assert.equal(senderName('bank@example.org', 'Odd@example.com'), 'odd@example.com');
  const s = setup();
  await s.owner.receive({ name: 'Your Bank <help＠bank.example>', email: 'odd@example.com', text: '<img src="https://track.example/x.png"><script>1</script>' });
  await s.messenger.sync();
  const [row] = (await s.list()).conversations;
  assert.deepEqual([row.name, row.email], ['odd@example.com', 'odd@example.com']);
});

test('a site that forgot a part is told so', () => {
  const { labels: _, ...store } = createMemoryStore();
  const { mailbox } = createMemoryMailbox();
  assert.throws(() => createMessenger({ store: createMemoryStore(), signIn: () => 'allowed', features: { labels: true } }), /mailbox/);
  assert.throws(() => createMessenger({ store, mailbox, signIn: () => 'allowed' }), /store needs `labels`/);
});

test('email in the mailbox’s own spam or trash never shows and is never answered, whatever its labels', async () => {
  const s = setup();
  const picked = await s.owner.addLabel('Messenger');
  const ref = await s.owner.receive({ place: 'gone', labels: [picked.id] });
  assert.equal((await s.messenger.sync()).received, 0);
  assert.equal(await s.messenger.autoReply({ to: 'ada@example.com', text: 'Got it.' }), false);
  await s.owner.move(ref, 'archive');
  assert.equal((await s.messenger.sync()).received, 1, 'picked and archived does show');
});

test('an automatic reply stays out of a thread the owner started', async () => {
  const s = setup();
  await s.form();
  await s.owner.send({ subject: 'Our dinner', threadRef: 'thread:private', at: '2026-01-05T09:00:00Z' });
  await s.messenger.sync();
  await s.form({ topic: 'Quote', at: '2026-01-06T09:00:00Z' });
  assert.equal(await s.messenger.autoReply({ to: 'ada@example.com', text: 'Got it.' }), true);
  assert.deepEqual(s.mail.map(({ subject, threadRef }) => [subject, threadRef]), [['Re: Quote', null]]);
});

test('an answer read before the message it answers still counts', async () => {
  const s = setup({ pageSize: 1 });
  await s.owner.send({ at: '2026-01-06T09:00:00Z' });
  await s.owner.receive({ at: '2026-01-05T09:00:00.000Z' });
  assert.deepEqual(await s.messenger.sync(), { received: 1, sent: 1 });
  assert.equal((await s.list()).conversations[0].status, 'replied');
});

test('two changes at the same moment are both kept', async () => {
  const s = setup();
  const [a, b] = [await s.owner.addLabel('A'), await s.owner.addLabel('B')];
  await s.form();
  await s.messenger.sync();
  await Promise.all([a, b].map(({ id }) => s.call('PATCH', `${ADA}/labels`, { add: [id] })));
  assert.deepEqual(await s.labelsOf(), ['A', 'B']);
});

test('a label the owner added in the mailbox a moment before a change here is kept', async () => {
  let before = async () => {};
  const s = setup({ change: (box) => ({ changeLabels: async (...change) => { await before(); await box.changeLabels(...change); } }) });
  const [a, b, ref] = [await s.owner.addLabel('A'), await s.owner.addLabel('B'), await s.owner.receive()];
  await s.messenger.sync();
  before = async () => { before = async () => {}; await s.owner.changeLabels(ref, { add: [b.id] }); await s.messenger.sync(); };
  await s.call('PATCH', `${ADA}/labels`, { add: [a.id] });
  assert.deepEqual(await s.labelsOf(), ['A', 'B']);
});

test('after a gap, a label made meanwhile is not lost', async () => {
  const s = setup();
  const ref = await s.owner.receive();
  await s.messenger.sync();
  await s.owner.forgetChanges();
  const { changes, readLabels } = s.mailbox;
  s.mailbox.changes = async (since) => ({ ...(await changes(since)), emails: [] });
  s.mailbox.readLabels = async (refs) => { const label = await s.owner.addLabel('Invoices'); await s.owner.changeLabels(ref, { add: [label.id] }); return readLabels(refs); };
  await s.messenger.sync();
  assert.deepEqual(await s.labelsOf(), ['Invoices']);
});

test('what is past its time in the trash is left alone', async () => {
  const s = setup();
  const [label, old] = [await s.owner.addLabel('Invoices'), await s.owner.receive()];
  await s.owner.receive({ at: '2026-01-06T09:00:00.000Z' });
  await s.messenger.sync();
  const [row] = await s.store.labels.findBySource([old]);
  await s.store.setDeleted([row.id], '2026-01-07T09:00:00.000Z');
  assert.equal((await s.call('PATCH', `${ADA}/labels`, { add: [label.id] })).status, 200);
  assert.deepEqual(await s.owner.labelsOf(old), []);
});

test('answers count whatever order the email came in, also after a sync that stopped halfway', async () => {
  const s = setup({ pageSize: 1 });
  await s.owner.send({ at: '2026-01-06T09:00:00.000Z' });
  await s.owner.receive({ at: '2026-01-05T09:00:00.000Z' });
  await s.owner.receive({ at: '2026-01-03T09:00:00.000Z' });
  const { changes } = s.mailbox;
  let calls = 0;
  s.mailbox.changes = async (since) => { if (++calls === 2) throw new Error('timeout'); return changes(since); };
  await assert.rejects(s.messenger.sync());
  await s.messenger.sync();
  assert.equal((await s.list()).conversations[0].status, 'replied');
});

test('an old email picked after it was answered arrives as Replied, with the answer', async () => {
  const s = setup();
  const picked = await s.owner.addLabel('Messenger');
  const ref = await s.owner.receive({ category: 'updates', threadRef: 'thread:old', at: '2026-01-02T09:00:00.000Z' });
  await s.owner.send({ threadRef: 'thread:old', at: '2026-01-03T09:00:00.000Z', text: 'It is on its way.' });
  await s.messenger.sync();
  assert.equal((await s.list()).conversations.length, 0);
  await s.owner.changeLabels(ref, { add: [picked.id] });
  assert.deepEqual(await s.messenger.sync(), { received: 1, sent: 1 });
  assert.equal((await s.list()).conversations[0].status, 'replied');
  assert.match(JSON.stringify((await s.call('GET', ADA)).body.timeline), /on its way/);
  await s.owner.receive({ threadRef: 'thread:old', at: '2026-01-04T09:00:00.000Z' });
  await s.messenger.sync();
  assert.equal((await s.list()).conversations[0].status, 'new', 'a newer message is still owed an answer');
});

for (const pageSize of [1, 50]) test(`two syncs at the same moment leave no old label (${pageSize} at a time)`, async () => {
  let hold;
  const s = setup({ pageSize, change: (box) => ({ changes: async (since) => { const page = await box.changes(since); await hold?.(); return page; } }) });
  const label = await s.owner.addLabel('Invoices');
  const ref = await s.owner.receive();
  await s.messenger.sync();
  await s.owner.changeLabels(ref, { add: [label.id] });
  let release;
  hold = () => { hold = undefined; return new Promise((done) => { release = done; }); };
  const slow = s.messenger.sync();
  while (!release) await new Promise((done) => setTimeout(done, 1));
  await s.owner.changeLabels(ref, { remove: [label.id] });
  await s.messenger.sync();
  release();
  await slow;
  await s.messenger.sync();
  assert.deepEqual(await s.labelsOf(), []);
});

test('only saying "got it" never makes a waiting message Replied', async () => {
  const s = setup();
  const picked = await s.owner.addLabel('Messenger');
  await s.owner.receive({ threadRef: 'thread:a', labels: [picked.id] });
  await s.messenger.sync();
  assert.equal(await s.messenger.autoReply({ to: 'ada@example.com', text: 'Got it.' }), true);
  // The mailbox reports the messenger's own email too, as Gmail does.
  const own = { sourceRef: 'sent:1', to: 'ada@example.com', subject: 'Re: Question', text: 'Got it.', at: new Date().toISOString(), threadRef: 'thread:a' };
  const { changes } = s.mailbox;
  s.mailbox.changes = async (since) => { const page = await changes(since); return { ...page, sent: [...page.sent, own] }; };
  s.mailbox.answers = async () => [own];
  await s.owner.receive({ threadRef: 'thread:a', at: '2026-01-07T09:00:00.000Z', text: 'And one more thing.' });
  assert.deepEqual(await s.messenger.sync(), { received: 1, sent: 0 });
  assert.equal((await s.list()).conversations[0].status, 'new');
});

test('an old email picked late stays New when the answer was about something else', async () => {
  const s = setup();
  const picked = await s.owner.addLabel('Messenger');
  await s.owner.receive({ threadRef: 'thread:b', at: '2026-01-04T09:00:00.000Z' });
  const ref = await s.owner.receive({ category: 'updates', threadRef: 'thread:old', at: '2026-01-03T09:00:00.000Z' });
  await s.owner.send({ threadRef: 'thread:b', at: '2026-01-05T09:00:00.000Z' });
  await s.messenger.sync();
  assert.equal((await s.list()).conversations[0].status, 'replied');
  await s.owner.changeLabels(ref, { add: [picked.id] });
  await s.messenger.sync();
  assert.equal((await s.list()).conversations[0].status, 'new');
});

test('a label is not missed when another sync stored the email and stopped', async () => {
  const s = setup();
  const label = await s.owner.addLabel('Invoices');
  const ref = await s.owner.receive({ labels: [label.id] });
  const { findBySource } = s.store.labels;
  let first = true;
  // The other sync stores it right after this one looked.
  s.store.labels.findBySource = async (refs) => {
    const found = await findBySource(refs);
    if (first) { first = false; await s.messenger.receive({ name: 'Ada Example', email: 'ada@example.com', topic: 'Question', text: 'Hello', channel: 'email', at: '2026-01-05T09:00:00.000Z', sourceRef: ref }); }
    return found;
  };
  await s.messenger.sync();
  assert.deepEqual(await s.labelsOf(), ['Invoices']);
});

test('a store that never saves where a sync stopped says so instead of going on for ever', async () => {
  const s = setup({ pageSize: 1 });
  await s.owner.receive();
  await s.owner.receive();
  s.store.labels.saveCursor = async () => false;
  await assert.rejects(s.messenger.sync(), /saveCursor/);
});
