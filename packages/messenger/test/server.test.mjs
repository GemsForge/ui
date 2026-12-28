import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMessenger } from '../dist/server.js';
import { createMemoryMail, createMemoryStore, createMemoryTemplates } from '../dist/testing.js';

const SITE = 'https://studio.example.com';
const ON = { replies: true, notes: true, nextActions: true, trash: true, spam: true };
const ADA = '/conversations/email%3Aada%40example.com';

function setup(over = {}) {
  const store = over.store ?? createMemoryStore();
  const mail = [];
  const errors = [];
  const messenger = createMessenger({
    store, signIn: () => 'allowed', features: ON, onError: (e) => errors.push(e),
    outgoing: { async send(email) { mail.push(email); return { sourceRef: `sent:${mail.length}`, threadRef: email.threadRef ?? 'thread:new' }; } },
    ...over,
  });
  const call = async (method, path, body, headers = { origin: SITE }) => {
    const response = await messenger.handle(new Request(`${SITE}/api/messenger${path}`, { method, headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }));
    return { status: response.status, body: await response.json(), headers: response.headers };
  };
  const from = (email, more = {}) => messenger.receive({ name: 'Ada Example', email, topic: 'Question', text: 'Hello', channel: 'form', at: '2026-01-05T09:00:00Z', ...more });
  return { store, mail, errors, messenger, call, from };
}
const statusOf = async (call, path = ADA) => (await call('GET', path)).body.conversation.status;

test('paths outside the messenger are left to the site', async () => {
  const { messenger } = setup();
  for (const path of ['/', '/api/messengers', '/api/other']) assert.equal(await messenger.handle(new Request(SITE + path)), null);
});

test('the sign-in check comes first, on every route', async () => {
  const touched = [];
  const store = new Proxy(createMemoryStore(), { get: (t, k) => { touched.push(k); return t[k]; } });
  const routes = [['GET', '/conversations'], ['GET', ADA], ['POST', `${ADA}/open`], ['PATCH', `${ADA}/status`], ['POST', `${ADA}/notes`], ['PUT', `${ADA}/next-action`],
    ['POST', `${ADA}/replies`], ['POST', `${ADA}/trash`], ['POST', `${ADA}/restore`], ['DELETE', ADA], ['DELETE', '/trash'], ['GET', '/nothing'],
    ['PATCH', `${ADA}/labels`], ['POST', '/labels'], ['POST', '/emails'], ['POST', '/emails/preview'], ['POST', '/batch'], ['POST', '/batch/undo'], ['POST', `${ADA}/preview`], ['POST', `${ADA}/drafts`], ['POST', `${ADA}/messages/1/trash`], ['POST', `${ADA}/messages/1/restore`], ['GET', '/templates'], ['POST', '/templates'], ['POST', '/templates/preview'], ['POST', '/templates/test'], ['PATCH', '/templates/1'], ['DELETE', '/templates/1']];
  const cases = [[undefined, 403], [() => 'signed-out', 401], [() => 'forbidden', 403], [() => true, 403], [() => undefined, 403], [async () => { throw new Error('down'); }, 500]];
  for (const [signIn, expected] of cases) {
    const { call } = setup({ signIn, store });
    for (const [method, path] of routes) assert.equal((await call(method, path, method === 'GET' ? undefined : {})).status, expected, `${method} ${path} ${signIn}`);
  }
  assert.deepEqual(touched, [], 'no data was read');
});

test('a change must come from the site itself', async () => {
  const { call, from } = setup({ settings: { trustedOrigins: ['http://localhost:5173'] } });
  await from('ada@example.com');
  for (const headers of [{}, { origin: 'https://evil.example' }, { origin: 'null' }]) assert.equal((await call('POST', `${ADA}/trash`, {}, headers)).status, 403);
  assert.equal((await call('POST', `${ADA}/open`, {}, { origin: 'http://localhost:5173' })).status, 200);
  assert.equal((await call('GET', '/conversations', undefined, {})).status, 200);
});

test('a feature that is off is refused by the server', async () => {
  const { call, from, mail, store } = setup({ features: {}, outgoing: { async send(e) { mail.push(e); } } });
  await from('ada@example.com');
  const refused = [['POST', `${ADA}/notes`, { text: 'x' }], ['PUT', `${ADA}/next-action`, { text: 'x' }], ['POST', `${ADA}/replies`, { text: 'x' }], ['PATCH', `${ADA}/status`, { status: 'spam' }],
    ['POST', `${ADA}/trash`], ['POST', `${ADA}/restore`], ['DELETE', `${ADA}?trash=1`], ['DELETE', '/trash'], ['GET', '/conversations?trash=1'], ['GET', `${ADA}?trash=1`],
    ['POST', `${ADA}/preview`, { text: 'x' }], ['POST', `${ADA}/drafts`, { text: 'x' }], ['POST', `${ADA}/messages/000001/trash`], ['POST', `${ADA}/messages/000001/restore`], ['GET', '/templates'], ['POST', '/templates', { name: 'x', body: 'x' }], ['POST', '/templates/preview', { body: 'x' }], ['POST', '/templates/test', { body: 'x' }], ['PATCH', '/templates/1', { status: 'on' }], ['DELETE', '/templates/1']];
  for (const [method, path, body] of refused) {
    const answer = await call(method, path, method === 'GET' ? undefined : body ?? {});
    assert.equal(answer.status, 403, `${method} ${path}`);
    assert.match(answer.body.error, /not turned on/);
  }
  assert.equal(mail.length, 0);
  assert.equal((await store.listMessages({ trashed: false, limit: 9 }))[0].status, 'new');
  assert.equal((await call('PATCH', `${ADA}/status`, { status: 'closed' })).status, 200);
  assert.deepEqual((await call('GET', '/conversations')).body.features, { replies: false, notes: false, nextActions: false, trash: false, spam: false, templates: false, quickReplies: false, autoReplies: false, labels: false, batch: false, newEmails: false, attachments: false });
  assert.throws(() => createMessenger({ store, signIn: () => 'allowed', features: { replies: true } }), /outgoing/);
});

test('statuses follow who wrote last', async () => {
  const { call, from, mail } = setup();
  await from('ada@example.com');
  assert.equal(await statusOf(call), 'new');
  assert.equal((await call('POST', `${ADA}/open`)).body.status, 'needs-reply');
  assert.equal((await call('POST', `${ADA}/replies`, { text: 'Got it', kind: 'ack' })).body.status, 'needs-reply');
  assert.equal((await call('POST', `${ADA}/replies`, { text: 'Here you go' })).body.status, 'replied');
  await from('ada@example.com', { at: new Date(Date.now() + 1000).toISOString() });
  assert.equal(await statusOf(call), 'new');
  assert.equal((await call('PATCH', `${ADA}/status`, { status: 'closed' })).body.status, 'closed');
  assert.equal((await call('POST', `${ADA}/open`)).body.status, 'closed', 'opening leaves a closed conversation closed');
  await from('ada@example.com', { at: new Date(Date.now() + 2000).toISOString() });
  assert.equal(await statusOf(call), 'new', 'a new message reopens it');
  await call('PATCH', `${ADA}/status`, { status: 'spam' });
  await from('ada@example.com', { at: new Date(Date.now() + 3000).toISOString() });
  assert.equal(await statusOf(call), 'spam', 'spam stays spam');
  assert.equal(mail.length, 2);
  const history = (await call('GET', ADA)).body.timeline.filter((i) => i.type === 'event').map((i) => i.text);
  assert.ok(history.includes('New → Needs reply (opened)') && history.includes('Needs reply → Replied (you replied)'), history.join());
});

test('spam follows the person even when their messages are in the trash', async () => {
  const { call, from } = setup();
  await from('ada@example.com');
  await call('PATCH', `${ADA}/status`, { status: 'spam' });
  await call('POST', `${ADA}/trash`);
  assert.equal((await from('ada@example.com')).status, 'spam');
});

test('the list groups, filters, searches, counts and pages', async () => {
  const { call, from } = setup({ settings: { pageSize: 2 } });
  await from('ada@example.com');
  await from('ADA@example.com', { at: '2026-01-06T09:00:00Z', topic: 'Quote', channel: 'email' });
  await from('grace@example.com', { name: 'Grace', at: '2026-01-07T09:00:00Z', text: 'About the deposit' });
  await from(null, { name: 'Zed', phone: '555 0100', at: '2026-01-08T09:00:00Z' });
  await from('spam@example.com', { name: 'Spammer', at: '2026-01-09T09:00:00Z' });
  await call('PATCH', '/conversations/email%3Aspam%40example.com/status', { status: 'spam' });
  const names = async (query) => (await call('GET', `/conversations?${query}`)).body.conversations.map((c) => c.name);
  const first = (await call('GET', '/conversations')).body;
  assert.deepEqual(first.conversations.map((c) => c.name), ['Zed', 'Grace']);
  assert.deepEqual(first.counts, { new: 3, 'needs-reply': 0, replied: 0, closed: 0, spam: 1, trash: 0 });
  assert.deepEqual([first.topics, first.channels, first.truncated], [['Question', 'Quote'], ['email', 'form'], false]);
  const second = (await call('GET', `/conversations?cursor=${encodeURIComponent(first.nextCursor)}`)).body;
  assert.deepEqual([second.conversations.map((c) => [c.name, c.messageCount]), second.nextCursor], [[['Ada Example', 2]], null]);
  assert.deepEqual(await names('q=DEPOSIT'), ['Grace']);
  assert.deepEqual(await names('q=5550100'), ['Zed']);
  assert.deepEqual(await names('topic=Quote'), ['Ada Example']);
  assert.deepEqual(await names('channel=email'), ['Ada Example']);
  assert.deepEqual(await names('status=spam'), ['Spammer']);
  assert.deepEqual(await names('status=all'), ['Spammer', 'Zed']);
  assert.deepEqual(await names('sort=name'), ['Ada Example', 'Grace']);
  assert.deepEqual(await names('sort=waiting'), ['Ada Example', 'Grace']);
  assert.deepEqual(await names('since=2026-01-07&until=2026-01-08'), ['Grace']);
  for (const bad of ['status=nope', 'sort=nope', 'since=nope', 'cursor=nope', 'cursor=[1]', `q=${'x'.repeat(101)}`]) assert.equal((await call('GET', `/conversations?${bad}`)).status, 422, bad);
});

test('the list answers "unchanged" to someone who has the latest, and follows the open conversation', async () => {
  const { call, from } = setup();
  await from('ada@example.com');
  await from('grace@example.com', { name: 'Grace' });
  await call('PATCH', `${ADA}/status`, { status: 'closed' });
  const ask = async (known, open = 'email:ada@example.com') => (await call('GET', `/conversations?status=new&open=${encodeURIComponent(open)}&known=${known}`)).body;
  const first = await ask('');
  assert.deepEqual([first.conversations.map((row) => row.name), first.open.status], [['Grace'], 'closed'], 'the open one is told apart from the filter');
  assert.deepEqual(await ask(first.version), { unchanged: true });
  assert.equal((await ask(first.version, 'email:nobody@example.com')).open, null);
  await call('PATCH', `${ADA}/status`, { status: 'replied' });
  const second = await ask(first.version);
  assert.deepEqual([second.open.status, second.counts.replied], ['replied', 1]);
  assert.notEqual(second.version, first.version);
});

test('the list says when there were more messages than it read', async () => {
  const { call, from } = setup({ settings: { scanLimit: 2 } });
  for (const name of ['a', 'b']) await from(`${name}@example.com`);
  assert.equal((await call('GET', '/conversations')).body.truncated, false);
  await from('c@example.com');
  const { body } = await call('GET', '/conversations');
  assert.deepEqual([body.truncated, body.conversations.length, body.counts.new], [true, 2, 2]);
});

test('a reply goes only to the person, escaped, in their thread', async () => {
  const { call, from, mail } = setup();
  await from('ada@example.com', { threadRef: 'thread:9', topic: 'Quote' });
  const answer = await call('POST', `${ADA}/replies`, { text: '<img src=x onerror=alert(1)>', subject: 'Hi\r\nBcc: grace@example.com', to: 'grace@example.com' });
  assert.equal(answer.status, 201);
  assert.deepEqual([mail[0].to, mail[0].threadRef, mail[0].subject], ['ada@example.com', 'thread:9', 'Hi Bcc: grace@example.com']);
  assert.match(mail[0].html, /&lt;img src=x/);
  await call('POST', `${ADA}/replies`, { text: 'Again' });
  assert.equal(mail[1].subject, 'Re: Quote');
  for (const body of [{ text: ' ' }, { text: 5 }, { text: 'x'.repeat(20_001) }, { text: 'x', kind: 'auto-ack' }]) assert.equal((await call('POST', `${ADA}/replies`, body)).status, 422);
  assert.equal(mail.length, 2);
});

test('a phone-only contact can hold notes and a next action, but not get email', async () => {
  const { call, from, mail } = setup();
  await from(null, { phone: '(555) 010-0123' });
  const path = '/conversations/phone%3A5550100123';
  assert.equal((await call('POST', `${path}/notes`, { text: 'Call after 3' })).status, 201);
  assert.equal((await call('PUT', `${path}/next-action`, { text: 'Call back' })).body.nextAction, 'Call back');
  const refused = await call('POST', `${path}/replies`, { text: 'Hi' });
  assert.deepEqual([refused.status, mail.length], [422, 0]);
  assert.match(refused.body.error, /email address/);
  const { body } = await call('GET', path);
  assert.deepEqual([body.canReply, body.conversation.nextAction], [false, 'Call back']);
});

test('the next action stays when a new message arrives, and can be cleared', async () => {
  const { call, from } = setup();
  await from('ada@example.com');
  await call('PUT', `${ADA}/next-action`, { text: 'Send quote' });
  await from('ada@example.com', { at: '2026-01-06T09:00:00Z' });
  assert.equal((await call('GET', ADA)).body.conversation.nextAction, 'Send quote');
  await call('PUT', `${ADA}/next-action`, { text: '' });
  assert.equal((await call('GET', ADA)).body.conversation.nextAction, '');
});

test('a failed send saves nothing, and a sent email that could not be saved says so', async () => {
  const failing = setup({ outgoing: { async send() { throw new Error('secret detail'); } } });
  await failing.from('ada@example.com');
  const answer = await failing.call('POST', `${ADA}/replies`, { text: 'Hi' });
  assert.equal(answer.status, 502);
  assert.doesNotMatch(answer.body.error, /secret/);
  assert.equal(failing.errors.length, 1);
  assert.equal(await statusOf(failing.call), 'new');
  const store = { ...createMemoryStore(), insertReply: async () => { throw new Error('full'); } };
  const unsaved = setup({ store });
  await unsaved.from('ada@example.com');
  const sent = await unsaved.call('POST', `${ADA}/replies`, { text: 'Hi' });
  assert.deepEqual([sent.status, unsaved.mail.length], [500, 1]);
  assert.match(sent.body.error, /Don’t send it again/);
});

test('trash, restore and delete', async () => {
  const { call, from } = setup();
  await from('ada@example.com');
  await from('grace@example.com');
  assert.equal((await call('DELETE', ADA)).status, 409, 'never deletes what is not in the trash');
  assert.equal((await call('POST', `${ADA}/trash`)).status, 200);
  assert.equal((await call('GET', ADA)).status, 404);
  assert.equal((await call('POST', `${ADA}/replies`, { text: 'Hi' })).status, 404);
  const trash = (await call('GET', '/conversations?trash=1')).body;
  assert.deepEqual([trash.conversations.length, trash.counts.trash, trash.counts.new], [1, 1, 1]);
  assert.equal((await call('GET', `${ADA}?trash=1`)).body.canReply, false);
  assert.equal((await call('POST', `${ADA}/restore`)).status, 200);
  assert.equal((await call('GET', ADA)).status, 200);
  await call('POST', `${ADA}/trash`);
  assert.equal((await call('DELETE', `${ADA}?trash=1`)).status, 200);
  assert.equal((await call('GET', `${ADA}?trash=1`)).status, 404);
  await call('POST', '/conversations/email%3Agrace%40example.com/trash');
  assert.equal((await call('DELETE', '/trash')).body.deleted, 1);
});

test('purging deletes only what has been in the trash long enough', async () => {
  const { from, messenger, store } = setup({ settings: { scanLimit: 2 } });
  const rows = [];
  for (let i = 0; i < 6; i++) rows.push((await from(`p${i}@example.com`)).id);
  await store.setDeleted(rows.slice(0, 4), new Date(Date.now() - 31 * 86_400_000).toISOString());
  await store.setDeleted([rows[4]], new Date().toISOString());
  assert.equal(await messenger.purgeTrash(), 4);
  assert.deepEqual([(await store.listMessages({ trashed: true, limit: 9 })).length, (await store.listMessages({ trashed: false, limit: 9 })).length], [1, 1]);
  const off = setup({ store, features: { ...ON, trash: false } });
  assert.equal(await off.messenger.purgeTrash(), 0);
});

test('emptying the trash stops when the store deletes nothing', async () => {
  const { call, from, errors } = setup({ settings: { scanLimit: 1 }, store: { ...createMemoryStore(), deleteMessages: async () => {} } });
  await from('ada@example.com');
  await call('POST', `${ADA}/trash`);
  assert.equal((await call('DELETE', '/trash')).status, 500);
  assert.match(errors[0].message, /did not delete/);
});

test('a store that ignores its filters can not lose live messages or mix people', async () => {
  const base = createMemoryStore();
  const every = () => base.listMessages({ trashed: false, limit: 99 });
  const { call, from, messenger } = setup({ store: { ...base, findMessages: every, listMessages: every } });
  await from('ada@example.com');
  await from('grace@example.com');
  assert.equal(await messenger.purgeTrash(), 0);
  assert.equal((await call('DELETE', '/trash')).body.deleted, 0);
  assert.equal((await call('GET', ADA)).body.conversation.messageCount, 1);
});

test('a mailbox sync stores each email once and marks what the owner answered', async () => {
  const mailbox = {
    received: [
      { name: 'Ada', email: 'ada@example.com', topic: 'Quote', text: 'Second', channel: 'email', at: '2026-01-07T09:00:00Z', sourceRef: 'm2', threadRef: 't1' },
      { name: 'Ada', email: 'ada@example.com', topic: 'Quote', text: 'First', channel: 'email', at: '2026-01-05T09:00:00Z', sourceRef: 'm1', threadRef: 't1' },
    ],
    sent: [{ to: 'Ada@example.com', subject: 'Re: Quote', text: 'Answer', at: '2026-01-06T09:00:00Z', sourceRef: 's1', threadRef: 't1' }, { to: 'stranger@example.com', subject: 'x', text: 'x', at: '2026-01-06T09:00:00Z', sourceRef: 's2' }],
  };
  const { messenger, call, store } = setup({ incoming: { fetch: async () => mailbox } });
  assert.deepEqual(await messenger.sync(), { received: 2, sent: 1 });
  assert.deepEqual(await messenger.sync(), { received: 0, sent: 0 });
  const { body } = await call('GET', ADA);
  assert.deepEqual(body.timeline.filter((i) => i.type !== 'event').map((i) => i.text), ['First', 'Answer', 'Second']);
  assert.equal(body.conversation.status, 'new', 'the later message is still owed an answer');
  assert.deepEqual((await store.listMessages({ trashed: false, limit: 9 })).map((r) => r.status), ['new', 'replied']);
});

test('incoming text is cleaned and capped', async () => {
  const { from } = setup();
  const row = await from('Ada@Example.com', { name: 'Ada\u0000\n Example', topic: 'x'.repeat(300), text: `a\r\nb\u0007${'c'.repeat(30_000)}` });
  assert.deepEqual([row.name, row.email, row.topic.length, row.text.slice(0, 4)], ['Ada Example', 'ada@example.com', 200, 'a\nbc']);
  assert.match(row.text, /\[Message shortened\.\]$/);
});

test('bad requests get a plain answer, and errors stay private', async () => {
  const { call, from } = setup();
  await from('ada@example.com');
  assert.equal((await call('POST', `${ADA}/notes`, '{nope')).status, 400);
  assert.equal((await call('POST', `${ADA}/notes`, '[]')).status, 400);
  assert.equal((await call('POST', `${ADA}/notes`, { text: 'x'.repeat(250_000) })).status, 413);
  assert.equal((await call('PATCH', `${ADA}/status`, { status: 'nope' })).status, 422);
  assert.equal((await call('GET', '/conversations/%E0%A4%A')).status, 404);
  assert.equal((await call('GET', '/conversations/email%3Anobody%40example.com')).status, 404);
  assert.equal((await call('PUT', `${ADA}/open`, {})).status, 405);
  const broken = setup({ store: { ...createMemoryStore(), listMessages: async () => { throw new Error('SQL: secret'); } } });
  const answer = await broken.call('GET', '/conversations');
  assert.equal(answer.status, 500);
  assert.doesNotMatch(JSON.stringify(answer.body), /secret/);
  assert.equal(broken.errors.length, 1);
  assert.match(answer.headers.get('cache-control'), /no-store/);
});

test('email not connected: the answers say so and nothing is sent, until it is connected again', async () => {
  let connected = false;
  const { call, from, mail, errors } = setup({ emailConnected: async () => { if (connected === null) throw new Error('lookup failed'); return connected; } });
  await from('ada@example.com');
  assert.equal((await call('GET', '/conversations')).body.emailConnected, false);
  const closed = (await call('GET', ADA)).body;
  assert.deepEqual([closed.emailConnected, closed.canReply], [false, false]);
  const refused = await call('POST', `${ADA}/replies`, { text: 'Hi' });
  assert.deepEqual([refused.status, mail.length], [409, 0]);
  connected = null;
  assert.equal((await call('GET', '/conversations')).body.emailConnected, false, 'a failed check counts as not connected');
  assert.equal(errors.length, 1);
  connected = true;
  assert.equal((await call('GET', ADA)).body.canReply, true);
  assert.equal((await call('POST', `${ADA}/replies`, { text: 'Hi' })).status, 201);
});

test('a site that never loses its connection leaves the check out', async () => {
  const { call } = setup();
  assert.equal((await call('GET', '/conversations')).body.emailConnected, true);
});

const LOOK = { name: 'Example Studio', colors: { band: '#1f3d36' }, contact: { name: 'Robin Example', phone: '(555) 010-0199' } };
const ALL = { ...ON, templates: true, quickReplies: true };
const full = (over = {}) => setup({ features: ALL, look: LOOK, templates: createMemoryTemplates(), ...over });
const VISIT = { name: 'Visit', body: 'Hi {{first_name}}, see you {{visit_day}}.' };
/** Creates a template and turns it on. */
const turnedOn = async (call, words = VISIT) => {
  const { id } = (await call('POST', '/templates', words)).body.template;
  await call('PATCH', `/templates/${id}`, { status: 'on' });
  return id;
};
const daysBack = (days) => new Date(Date.now() - days * 86_400_000).toISOString();

test('a template is created off, edited, turned on, archived and deleted', async () => {
  const { call } = full();
  const created = await call('POST', '/templates', { ...VISIT, status: 'on' });
  assert.equal(created.status, 201);
  const { id, status, format, subject } = created.body.template;
  assert.deepEqual([status, format, subject], ['off', 'text', '']);
  const edited = await call('PATCH', `/templates/${id}`, { name: 'Visit us', subject: 'A visit' });
  assert.deepEqual([edited.body.template.name, edited.body.template.body], ['Visit us', VISIT.body]);
  for (const next of ['on', 'archived', 'off']) assert.equal((await call('PATCH', `/templates/${id}`, { status: next })).body.template.status, next);
  const list = (await call('GET', '/templates')).body;
  assert.deepEqual([list.templates.length, list.templates[0].name], [1, 'Visit us']);
  for (const detail of ['first_name', 'email', 'topic', 'business_name', 'business_phone']) assert.ok(list.details.includes(detail), detail);
  assert.equal((await call('DELETE', `/templates/${id}`)).status, 200);
  for (const [method, body] of [['PATCH', { status: 'on' }], ['DELETE']]) assert.equal((await call(method, `/templates/${id}`, body)).status, 404);
  assert.deepEqual((await call('GET', '/templates')).body.templates, []);
});

test('a template that could not work is refused', async () => {
  const { call } = full();
  for (const wrong of [{ body: 'x' }, { name: 'x' }, { name: ' ', body: 'x' }, { name: 'x', body: 'x', format: 'pdf' }, { name: 'x', body: 'x'.repeat(50_001) }, { name: 'x'.repeat(81), body: 'x' }, { name: 'x', body: 'Hi {{first name}}' }, { name: 'x', body: 'Hi {{first_name' }, { name: 'x', body: 5 }]) {
    assert.equal((await call('POST', '/templates', wrong)).status, 422, JSON.stringify(wrong).slice(0, 60));
  }
  assert.equal((await call('POST', '/templates', { name: 'Pasted', format: 'page', body: '<style>@media print{p{color:red}}</style><p>Hi</p>' })).status, 201);
  assert.equal((await call('PUT', '/templates/1', {})).status, 405);
});

test('a template is previewed in the company look, cleaned, for a made-up person', async () => {
  const { call } = full({ details: () => ({ Hours: 'Nine to five' }) });
  const { status, body } = await call('POST', '/templates/preview', { body: '<p>Hi {{first_name}}, {{hours}}</p><script>x</script>', format: 'html' });
  assert.equal(status, 200);
  assert.match(body.html, /Example Studio.*Hi Sam, Nine to five.*Robin Example/s);
  assert.deepEqual([body.removed, /<script/.test(body.html)], [['script'], false]);
  assert.equal((await call('POST', '/templates/preview', { body: 'half {{fir' })).status, 200, 'while it is still being typed');
});

test('a template is sent only when it is on, filled in and just as it was checked', async () => {
  const { call, from, mail } = full();
  await from('ada@example.com');
  const template = (await call('POST', '/templates', VISIT)).body.template.id;
  const details = { visit_day: 'Monday' };
  for (const status of ['off', 'archived']) {
    await call('PATCH', `/templates/${template}`, { status });
    for (const path of ['preview', 'replies']) assert.deepEqual([(await call('POST', `${ADA}/${path}`, { template, details })).status], [409], `${status} ${path}`);
  }
  await call('PATCH', `/templates/${template}`, { status: 'on' });
  const empty = (await call('POST', `${ADA}/preview`, { template })).body;
  assert.deepEqual([empty.missing, empty.fields], [['visit_day'], [{ name: 'visit_day', required: true }]]);
  const refused = await call('POST', `${ADA}/replies`, { template, preview: empty.preview });
  assert.deepEqual([refused.status, refused.body.error], [422, 'Fill in first: Visit day.']);
  const seen = (await call('POST', `${ADA}/preview`, { template, details })).body;
  assert.deepEqual([seen.to, seen.subject, seen.text, seen.format], ['ada@example.com', 'Re: Question', 'Hi Ada, see you Monday.', 'text']);
  assert.equal((await call('POST', `${ADA}/replies`, { template, details })).status, 409, 'not without a preview');
  assert.equal((await call('POST', `${ADA}/replies`, { template, details: { visit_day: 'Friday' }, preview: seen.preview })).status, 409, 'not with other words');
  await call('PATCH', `/templates/${template}`, { body: 'Hi {{first_name}}, not {{visit_day}}.' });
  assert.equal((await call('POST', `${ADA}/replies`, { template, details, preview: seen.preview })).status, 409, 'not after a change');
  assert.equal(mail.length, 0);
  const again = (await call('POST', `${ADA}/preview`, { template, details })).body;
  const sent = await call('POST', `${ADA}/replies`, { template, details, preview: again.preview });
  assert.deepEqual([sent.status, sent.body.status, mail.length, mail[0].html], [201, 'replied', 1, again.html]);
  assert.equal((await call('POST', `${ADA}/preview`, { template: 'gone' })).status, 404);
  assert.equal((await call('POST', `${ADA}/preview`, { template, text: 'both' })).status, 422);
});

test('unsafe HTML in a template never reaches the email', async () => {
  const { call, from, mail } = full();
  await from('ada@example.com', { name: '<img src=x onerror=alert(1)>' });
  const template = await turnedOn(call, { name: 'Code', format: 'html', body: '<p onclick="x()">Hi {{name}}</p><a href="javascript:x()">Go</a><script>x()</script>' });
  const { preview, removed, html } = (await call('POST', `${ADA}/preview`, { template })).body;
  assert.deepEqual(removed.sort(), ['href', 'onclick', 'script']);
  await call('POST', `${ADA}/replies`, { template, preview });
  for (const out of [html, mail[0].html]) assert.doesNotMatch(out, /<script|onclick|javascript:|<img src=x/);
});

test('a typed reply goes out in the company look, and can be checked first', async () => {
  const { call, from, mail } = full();
  await from('ada@example.com');
  const typed = { text: 'Use {{this}} & <that>' };
  const { preview, html } = (await call('POST', `${ADA}/preview`, typed)).body;
  assert.equal(mail.length, 0, 'a preview sends nothing');
  assert.equal((await call('POST', `${ADA}/replies`, { ...typed, text: 'Other', preview })).status, 409);
  assert.equal((await call('POST', `${ADA}/replies`, { ...typed, preview })).status, 201);
  assert.equal(mail[0].html, html);
  assert.match(html, /Example Studio.*Use {{this}} &amp; &lt;that&gt;.*Robin Example/s);
  assert.match(mail[0].text, /^Use {{this}} & <that>\n\nRobin Example/);
});

test('a quick reply says "got it" and never marks a conversation Replied', async () => {
  const { call, from, mail, store } = full();
  await from('ada@example.com', { name: 'https://spam.example win' });
  const { quickReplies } = (await call('GET', ADA)).body;
  assert.deepEqual(quickReplies.map(({ id }) => id), ['received', 'today', 'reviewing']);
  const { preview, text } = (await call('POST', `${ADA}/preview`, { quickReply: 'received' })).body;
  assert.match(text, /^Hi there,/, 'a name that is not a name is not repeated');
  assert.equal((await call('POST', `${ADA}/replies`, { quickReply: 'received' })).status, 409);
  const sent = await call('POST', `${ADA}/replies`, { quickReply: 'received', kind: 'reply', preview });
  assert.deepEqual([sent.status, sent.body.status, mail.length], [201, 'new', 1]);
  assert.equal(await statusOf(call), 'new');
  const [row] = await store.listMessages({ trashed: false, limit: 1 });
  assert.equal((await store.listReplies([row.id]))[0].kind, 'ack');
  assert.equal((await call('POST', `${ADA}/preview`, { quickReply: 'nope' })).status, 404);
  const own = full({ quickReplies: [{ id: 'hi', label: 'Hi', text: 'Hi {{first_name}}' }] });
  await own.from('ada@example.com');
  assert.deepEqual((await own.call('GET', ADA)).body.quickReplies, [{ id: 'hi', label: 'Hi' }]);
});

test('an automatic reply goes out only when the owner switched it on, once, to someone new', async () => {
  let on = false;
  const auto = { to: 'ada@example.com', text: 'Hi {{first_name}}, thank you.' };
  const { messenger, call, from, mail } = full({ features: { ...ALL, autoReplies: true }, autoRepliesOn: () => on });
  assert.equal(await messenger.autoReply(auto), false, 'switched off');
  on = true;
  assert.equal(await messenger.autoReply(auto), false, 'nobody has written');
  await from('ada@example.com');
  assert.equal(await messenger.autoReply(auto), true);
  assert.equal(await messenger.autoReply(auto), false, 'once');
  await from('ada@example.com', { at: new Date().toISOString() });
  assert.equal(await messenger.autoReply(auto), false, 'not twice in a day');
  assert.deepEqual([mail.length, await statusOf(call)], [1, 'new']);
  assert.match(mail[0].html, /Example Studio.*Hi Ada, thank you/s);
  await from('open@example.com');
  await call('POST', '/conversations/email%3Aopen%40example.com/open');
  assert.equal(await messenger.autoReply({ ...auto, to: 'open@example.com' }), false, 'the owner is already on it');
  await from('spam@example.com');
  await call('PATCH', '/conversations/email%3Aspam%40example.com/status', { status: 'spam' });
  assert.equal(await messenger.autoReply({ ...auto, to: 'spam@example.com' }), false, 'spam');
  await from('grace@example.com');
  await assert.rejects(messenger.autoReply({ to: 'grace@example.com', text: 'Hi {{unknown}}' }), /needs unknown/);
  assert.equal(mail.length, 1);
  const off = full({ autoRepliesOn: () => true });
  await off.from('ada@example.com');
  assert.equal(await off.messenger.autoReply(auto), false, 'the feature is off');
  const broken = full({ features: { ...ALL, autoReplies: true }, autoRepliesOn: () => { throw new Error('down'); } });
  await broken.from('ada@example.com');
  assert.equal(await broken.messenger.autoReply(auto), false, 'a check that fails counts as off');
});

test('trash can be restored until its time has passed, even before the clean-up runs', async () => {
  const { call, from, store } = full({ settings: { trashDays: 7 } });
  const { id } = await from('ada@example.com');
  await store.setDeleted([id], daysBack(6.9));
  assert.equal((await call('GET', '/conversations?trash=1')).body.trashDays, 7);
  assert.equal((await call('POST', `${ADA}/restore`)).status, 200);
  assert.equal((await call('GET', ADA)).status, 200);
  await store.setDeleted([id], daysBack(7.1));
  assert.equal((await call('POST', `${ADA}/restore`)).status, 404);
  assert.equal((await call('GET', `${ADA}?trash=1`)).status, 404);
  const { conversations, counts } = (await call('GET', '/conversations?trash=1')).body;
  assert.deepEqual([conversations.length, counts.trash], [0, 0]);
});

test('a feature that is on needs its settings', () => {
  const base = { store: createMemoryStore(), signIn: () => 'allowed', outgoing: { send: async () => {} } };
  assert.throws(() => createMessenger({ ...base, features: { templates: true }, look: LOOK }), /templates/);
  assert.throws(() => createMessenger({ ...base, features: { templates: true }, templates: createMemoryTemplates() }), /look/);
  assert.throws(() => createMessenger({ ...base, features: { autoReplies: true } }), /autoRepliesOn/);
});

test('a test goes to the owner only, and to no conversation', async () => {
  const { call, mail, from, store } = full({ testTo: async () => 'Owner@example.com' });
  await from('ada@example.com');
  assert.equal((await call('GET', '/templates')).body.canTest, true);
  const sent = await call('POST', '/templates/test', { body: '<p>Hi {{first_name}}</p><script>x</script>', format: 'html', to: 'ada@example.com' });
  assert.deepEqual([sent.status, sent.body.to, mail.length, mail[0].to, mail[0].subject], [201, 'owner@example.com', 1, 'owner@example.com', 'Test: Re: Question']);
  assert.match(mail[0].html, /Example Studio.*Hi Sam/s);
  assert.doesNotMatch(mail[0].html, /<script/);
  assert.deepEqual(await store.listReplies([(await store.listMessages({ trashed: false, limit: 1 }))[0].id]), []);
  assert.equal((await call('POST', '/templates/test', { body: ' ' })).status, 422);
  const none = full();
  assert.deepEqual([(await none.call('GET', '/templates')).body.canTest, (await none.call('POST', '/templates/test', { body: 'x' })).status], [false, 403]);
  assert.equal((await full({ testTo: 'nobody' }).call('POST', '/templates/test', { body: 'x' })).status, 409);
  assert.equal((await full({ testTo: 'o@example.com', emailConnected: () => false }).call('POST', '/templates/test', { body: 'x' })).status, 409);
});

test('undo brings back only what that click moved, and the date is the first to go', async () => {
  const { call, from, store } = full();
  await from('ada@example.com');
  const at = daysBack(20);
  await store.setDeleted((await store.listMessages({ trashed: false, limit: 5 })).map((row) => row.id), at);
  await from('ada@example.com');
  const path = '/conversations/email:ada%40example.com';
  const moved = await call('POST', `${path}/trash`, {});
  assert.equal((await call('GET', `${path}?trash=1`)).body.conversation.deletedAt, at);
  assert.equal((await call('POST', `${path}/restore?at=${moved.body.at}`, {})).status, 200);
  assert.deepEqual([(await store.listMessages({ trashed: false, limit: 5 })).length, (await store.listMessages({ trashed: true, limit: 5 })).length], [1, 1]);
  assert.equal((await call('POST', `${path}/restore?at=${moved.body.at}`, {})).status, 404);
  assert.equal((await call('POST', `${path}/restore`, {})).status, 200);
});

test('an automatic reply that could not be sent is false, so the contact form still works', async () => {
  const { messenger, from } = full({ autoRepliesOn: () => true, outgoing: { send: async () => { throw new Error('down'); } } });
  await from('ada@example.com');
  assert.equal(await messenger.autoReply({ to: 'ada@example.com', text: 'Hi' }), false);
});

// Drafts in the owner's mailbox (GemsForge/ui#215).
const drafting = (over = {}) => { const box = createMemoryMail(); return { box, ...full({ outgoing: box, ...over }) }; };

test('a typed reply is saved as a draft: same look, same thread, a link, and never Replied', async () => {
  const { box, call, from } = drafting();
  await from('ada@example.com', { threadRef: 'thread:9', topic: 'Quote' });
  await call('POST', `${ADA}/open`);
  assert.equal((await call('GET', ADA)).body.canDraft, true);
  const typed = { text: 'Use <b> & more', to: 'grace@example.com' };
  const { html } = (await call('POST', `${ADA}/preview`, typed)).body;
  const saved = await call('POST', `${ADA}/drafts`, typed);
  assert.deepEqual([saved.status, saved.body], [201, { saved: true, url: 'https://mail.example.com/drafts/1' }]);
  assert.deepEqual([box.sent.length, box.drafts.length], [0, 1]);
  const [draft] = box.drafts;
  assert.deepEqual([draft.to, draft.subject, draft.threadRef, draft.html], ['ada@example.com', 'Re: Quote', 'thread:9', html]);
  assert.match(draft.html, /Example Studio.*Use &lt;b&gt; &amp; more/s);
  const { body } = await call('GET', ADA);
  assert.equal(body.conversation.status, 'needs-reply');
  assert.ok(body.conversation.waitingSince, 'an answer is still owed');
  assert.deepEqual(body.timeline.filter((i) => i.type === 'reply'), []);
  const line = body.timeline.at(-1);
  assert.deepEqual([line.type, line.kind, line.text], ['event', 'draft', 'https://mail.example.com/drafts/1']);
});

test('a filled-in template is saved as a draft, as it was checked, and starts a thread when there is none', async () => {
  const { box, call, from } = drafting();
  await from('ada@example.com');
  const template = await turnedOn(call);
  const empty = (await call('POST', `${ADA}/preview`, { template })).body;
  assert.equal((await call('POST', `${ADA}/drafts`, { template, preview: empty.preview })).status, 422, 'a detail is missing');
  const details = { visit_day: 'Monday' };
  assert.equal((await call('POST', `${ADA}/drafts`, { template, details })).status, 409, 'not without a preview');
  const { preview, html } = (await call('POST', `${ADA}/preview`, { template, details })).body;
  assert.equal((await call('POST', `${ADA}/drafts`, { template, details, preview })).status, 201);
  assert.deepEqual([box.drafts.length, box.drafts[0].html, box.drafts[0].threadRef], [1, html, null]);
  assert.equal(await statusOf(call), 'new', 'a draft changes no status');
  const quick = (await call('POST', `${ADA}/preview`, { quickReply: 'received' })).body;
  assert.equal((await call('POST', `${ADA}/drafts`, { quickReply: 'received', preview: quick.preview })).status, 422);
  assert.equal((await call('POST', `${ADA}/drafts`, { text: 'Got it', kind: 'ack' })).status, 422);
  assert.equal(box.drafts.length, 1);
});

test('a draft that was not saved says so, and leaves no line', async () => {
  const box = { ...createMemoryMail(), saveDraft: async () => { throw new Error('secret detail'); } };
  const { call, from, errors } = full({ outgoing: box });
  await from('ada@example.com');
  const answer = await call('POST', `${ADA}/drafts`, { text: 'Hi' });
  assert.deepEqual([answer.status, answer.body.error], [502, 'The draft wasn’t saved. Please try again.']);
  assert.equal(errors.length, 1);
  assert.equal((await call('GET', ADA)).body.timeline.length, 1);
  const away = drafting({ emailConnected: () => false });
  await away.from('ada@example.com');
  assert.equal((await away.call('GET', ADA)).body.canDraft, false);
  const refused = await away.call('POST', `${ADA}/drafts`, { text: 'Hi' });
  assert.deepEqual([refused.status, refused.body.error, away.box.drafts.length], [409, 'Email isn’t connected, so nothing was saved.', 0]);
});

test('a site whose mailbox can not save drafts does not offer it', async () => {
  const { call, from } = full();
  await from('ada@example.com');
  assert.deepEqual([(await call('GET', ADA)).body.canDraft, (await call('POST', `${ADA}/drafts`, { text: 'Hi' })).status], [false, 403]);
});

test('a saved draft is never called unsaved, and only an https link is kept', async () => {
  for (const url of ['javascript:alert(1)', 'http://mail.example.com/1', 'https://', undefined]) {
    const { call, from, errors } = full({ outgoing: { ...createMemoryMail(), saveDraft: async () => ({ url }) } });
    await from('ada@example.com');
    const saved = await call('POST', `${ADA}/drafts`, { text: 'Hi' });
    assert.deepEqual([saved.status, saved.body.url, errors.length], [201, '', 1], String(url));
    assert.equal((await call('GET', ADA)).body.timeline.at(-1).text, '');
  }
  for (const insertEvent of [async () => { throw new Error('full'); }, () => { throw new Error('full'); }]) {
    const { call, from, errors } = drafting({ store: { ...createMemoryStore(), insertEvent } });
    await from('ada@example.com');
    assert.equal((await call('POST', `${ADA}/drafts`, { text: 'Hi' })).status, 201);
    assert.equal(errors.length, 1);
  }
});

test('a draft counts as Replied once the owner has sent it from the mailbox', async () => {
  const sent = [];
  const { call, from, messenger } = drafting({ incoming: { fetch: async () => ({ received: [], sent }) } });
  await from('ada@example.com');
  await call('POST', `${ADA}/drafts`, { text: 'Hi' });
  await messenger.sync();
  assert.equal(await statusOf(call), 'new');
  sent.push({ to: 'ada@example.com', subject: 'Re: Question', text: 'Hi', at: new Date().toISOString(), sourceRef: 's1' });
  await messenger.sync();
  assert.equal(await statusOf(call), 'replied');
});

// Deleting one message (GemsForge/ui#216).
const DAY1 = '2026-01-05T09:00:00.000Z';
const DAY3 = '2026-01-07T09:00:00.000Z';
/** Ada wrote, was answered by email the next day, and wrote again. */
async function answered(over = {}) {
  const s = full(over);
  const first = await s.from('ada@example.com', { text: 'First', topic: 'Workshop' });
  await s.messenger.recordSentEmail({ to: 'ada@example.com', subject: 'Re: Workshop', text: 'Answer', at: '2026-01-06T09:00:00Z', sourceRef: 's1' });
  const second = await s.from('ada@example.com', { text: 'Second', topic: 'Quote', at: DAY3, channel: 'email', threadRef: 't1' });
  await s.call('POST', `${ADA}/open`);
  const one = (id, action) => s.call('POST', `${ADA}/messages/${id}/${action}`);
  const list = async (query = '') => (await s.call('GET', `/conversations${query}`)).body;
  const said = async (query = '') => (await s.call('GET', `${ADA}${query}`)).body.timeline.filter((i) => i.type !== 'event').map((i) => i.text);
  return { ...s, first, second, one, list, said };
}

test('deleting the newest message leaves the rest, with its status, preview and count', async () => {
  const s = await answered();
  await s.call('POST', `${ADA}/notes`, { text: 'A note' });
  await s.call('PUT', `${ADA}/next-action`, { text: 'Send quote' });
  const { status, body } = await s.one(s.second.id, 'trash');
  assert.equal(status, 200);
  const [row] = (await s.list()).conversations;
  assert.deepEqual(body.conversation, row);
  assert.deepEqual([row.status, row.preview, row.topic, row.messageCount, row.newCount, row.waitingSince, row.nextAction, row.deletedAt], ['replied', 'First', 'Workshop', 1, 0, null, 'Send quote', null]);
  assert.equal(row.lastAt, '2026-01-06T09:00:00.000Z');
  const { counts } = await s.list();
  assert.deepEqual([counts.replied, counts['needs-reply'], counts.trash], [1, 0, 1]);
  assert.deepEqual(await s.said(), ['First', 'Answer']);
  assert.ok((await s.call('GET', ADA)).body.timeline.some((i) => i.text === 'A note'), 'the note stays');
  const [trashed] = (await s.list('?trash=1')).conversations;
  assert.deepEqual([trashed.preview, trashed.messageCount, trashed.deletedAt], ['Second', 1, body.at]);
  const back = await s.one(s.second.id, 'restore');
  assert.deepEqual([back.body.conversation.status, back.body.conversation.preview, back.body.conversation.messageCount, back.body.trashed], ['needs-reply', 'Second', 2, null]);
  assert.deepEqual(await s.said(), ['First', 'Answer', 'Second']);
  const history = (await s.call('GET', ADA)).body.timeline.map((i) => i.text);
  assert.ok(history.includes('Needs reply → Replied (message deleted)') && history.includes('Replied → Needs reply (message restored)'), history.join());
});

test('replies and history outlive the message they answered', async () => {
  const s = await answered();
  await s.one(s.first.id, 'trash');
  assert.deepEqual(await s.said(), ['Answer', 'Second']);
  assert.equal(await statusOf(s.call), 'needs-reply');
  await s.call('DELETE', `${ADA}?trash=1`);
  assert.deepEqual(await s.said(), ['Answer', 'Second']);
});

test('a next action set before the newest message stays when the older one goes', async () => {
  const { call, from } = full();
  const first = await from('ada@example.com');
  await call('PUT', `${ADA}/next-action`, { text: 'Call' });
  await from('ada@example.com', { at: DAY3 });
  await call('POST', `${ADA}/messages/${first.id}/trash`);
  assert.equal((await call('GET', ADA)).body.conversation.nextAction, 'Call');
  await call('PUT', `${ADA}/next-action`, { text: '' });
  await call('POST', `${ADA}/messages/${first.id}/restore`);
  assert.equal((await call('GET', ADA)).body.conversation.nextAction, '', 'a cleared one does not come back');
});

test('deleting the only message moves the whole conversation to the trash', async () => {
  const { call, from } = full();
  const { id } = await from('ada@example.com');
  await call('POST', `${ADA}/notes`, { text: 'A note' });
  const { body } = await call('POST', `${ADA}/messages/${id}/trash`);
  assert.equal(body.conversation, null);
  assert.equal((await call('GET', ADA)).status, 404);
  assert.ok((await call('GET', `${ADA}?trash=1`)).body.timeline.some((i) => i.text === 'A note'), 'its notes go with it');
  assert.equal((await call('POST', `${ADA}/restore?at=${body.at}`)).status, 200);
  assert.ok((await call('GET', ADA)).body.timeline.some((i) => i.text === 'A note'));
});

test('a restored message follows what happened to the conversation meanwhile', async () => {
  for (const [change, expected] of [[(s) => s.call('PATCH', `${ADA}/status`, { status: 'closed' }), 'closed'], [(s) => s.call('PATCH', `${ADA}/status`, { status: 'spam' }), 'spam'], [(s) => s.call('POST', `${ADA}/replies`, { text: 'Hi' }), 'replied'], [async () => {}, 'needs-reply']]) {
    const s = await answered();
    await s.one(s.second.id, 'trash');
    await change(s);
    assert.equal((await s.one(s.second.id, 'restore')).body.conversation.status, expected);
  }
  const s = await answered();
  await s.call('PATCH', `${ADA}/status`, { status: 'spam' });
  await s.one(s.second.id, 'trash');
  await s.call('PATCH', `${ADA}/status`, { status: 'needs-reply' });
  assert.equal((await s.one(s.second.id, 'restore')).body.conversation.status, 'needs-reply', 'not spam again');
});

test('one message can be restored from a conversation in the trash, with its history, until its time has passed', async () => {
  const s = await answered({ settings: { trashDays: 7 } });
  const { at } = (await s.call('POST', `${ADA}/trash`)).body;
  const { body } = await s.one(s.first.id, 'restore');
  assert.deepEqual([body.conversation.messageCount, body.trashed.messageCount, body.trashed.deletedAt], [1, 1, at]);
  assert.deepEqual(await s.said(), ['First', 'Answer']);
  await s.store.setDeleted([s.second.id], daysBack(7.1));
  assert.equal((await s.one(s.second.id, 'restore')).status, 404);
  assert.equal(await s.messenger.purgeTrash(), 1);
  assert.deepEqual(await s.said(), ['First', 'Answer']);
});

test('restoring one message leaves an older conversation in the trash alone', async () => {
  const s = full();
  await s.from('ada@example.com', { text: 'Old' });
  await s.call('POST', `${ADA}/notes`, { text: 'Old note' });
  await s.call('POST', `${ADA}/trash`);
  await new Promise((resolve) => setTimeout(resolve, 5));
  await s.from('ada@example.com', { at: DAY3 });
  const second = await s.from('ada@example.com', { at: '2026-01-08T09:00:00Z' });
  await s.call('POST', `${ADA}/messages/${second.id}/trash`);
  await s.call('POST', `${ADA}/messages/${second.id}/restore`);
  assert.ok(!(await s.call('GET', ADA)).body.timeline.some((i) => i.text === 'Old note'));
  assert.ok((await s.call('GET', `${ADA}?trash=1`)).body.timeline.some((i) => i.text === 'Old note'));
});

test('a mailbox sync does not bring a deleted message back', async () => {
  const received = [{ name: 'Ada', email: 'ada@example.com', topic: 'Quote', text: 'One', channel: 'email', at: DAY1, sourceRef: 'm1' }, { name: 'Ada', email: 'ada@example.com', topic: 'Quote', text: 'Two', channel: 'email', at: DAY3, sourceRef: 'm2' }];
  const { call, messenger, store } = full({ incoming: { fetch: async () => ({ received, sent: [] }) } });
  await messenger.sync();
  const { id } = (await store.listMessages({ trashed: false, limit: 1 }))[0];
  await call('POST', `${ADA}/messages/${id}/trash`);
  assert.deepEqual(await messenger.sync(), { received: 0, sent: 0 });
  await call('DELETE', '/trash');
  assert.deepEqual(await messenger.sync(), { received: 0, sent: 0 });
  assert.deepEqual((await store.listMessages({ trashed: false, limit: 9 })).map((row) => row.text), ['One']);
});

test('only this person\'s messages can be moved, once', async () => {
  const s = await answered();
  const other = await s.from('grace@example.com');
  assert.equal((await s.one(other.id, 'trash')).status, 404);
  assert.equal((await s.one('%', 'trash')).status, 404);
  assert.equal((await s.one(s.first.id, 'delete')).status, 405);
  assert.equal((await s.one(s.first.id, 'trash')).status, 200);
  assert.equal((await s.one(s.first.id, 'trash')).status, 404);
  assert.equal((await s.one(s.first.id, 'restore')).status, 200);
  assert.equal((await s.one(s.first.id, 'restore')).status, 404);
  assert.equal((await s.call('GET', ADA)).body.timeline.find((i) => i.text === 'Second').emailed, true);
});

test('a reply that is on its way when its message is deleted stays in the conversation', async () => {
  let during;
  const outgoing = { ...createMemoryMail(), send: async () => { await during(); return {}; } };
  const s = await answered({ outgoing });
  during = () => s.one(s.second.id, 'trash');
  assert.equal((await s.call('POST', `${ADA}/replies`, { text: 'On its way' })).body.status, 'replied');
  assert.deepEqual(await s.said(), ['First', 'Answer', 'On its way']);
});

const pause = () => new Promise((resolve) => setTimeout(resolve, 5));

test('a restored message brings back the history it left, after the rest was deleted too', async () => {
  for (const whole of [false, true]) {
    const s = await answered();
    await s.call('POST', `${ADA}/notes`, { text: 'A note' });
    await s.one(s.first.id, 'trash');
    await pause();
    // It moves on to a message that came later, too.
    const third = await s.from('ada@example.com', { text: 'Third', at: new Date().toISOString() });
    await s.one(s.second.id, 'trash');
    await pause();
    await (whole ? s.call('POST', `${ADA}/trash`) : s.one(third.id, 'trash'));
    await s.one(s.first.id, 'restore');
    await s.call('DELETE', `${ADA}?trash=1`);
    assert.deepEqual(await s.said(), ['First', 'Answer']);
    assert.ok((await s.call('GET', ADA)).body.timeline.some((i) => i.text === 'A note'));
  }
});

test('undoing one click brings back the history that moved on since', async () => {
  const s = await answered();
  await s.call('POST', `${ADA}/notes`, { text: 'A note' });
  const { at } = (await s.one(s.first.id, 'trash')).body;
  await pause();
  await s.one(s.second.id, 'trash');
  await s.call('POST', `${ADA}/restore?at=${at}`);
  await s.call('DELETE', `${ADA}?trash=1`);
  assert.deepEqual(await s.said(), ['First', 'Answer']);
  assert.ok((await s.call('GET', ADA)).body.timeline.some((i) => i.text === 'A note'));
});

test('a newer conversation in the trash keeps its own history', async () => {
  const s = full();
  const old = await s.from('ada@example.com', { text: 'Old' });
  await s.call('POST', `${ADA}/trash`);
  await pause();
  await s.from('ada@example.com', { text: 'New', at: new Date().toISOString() });
  await s.call('POST', `${ADA}/notes`, { text: 'New note' });
  await s.call('POST', `${ADA}/trash`);
  await s.call('POST', `${ADA}/messages/${old.id}/restore`);
  assert.ok((await s.call('GET', `${ADA}?trash=1`)).body.timeline.some((i) => i.text === 'New note'));
});

test('messages deleted in one click share their history when one is restored', async () => {
  const s = await answered();
  await s.call('POST', `${ADA}/notes`, { text: 'A note' });
  await s.call('POST', `${ADA}/trash`);
  await s.one(s.first.id, 'restore');
  assert.ok((await s.call('GET', ADA)).body.timeline.some((i) => i.text === 'A note'), 'the note was on the other message');
});

test('a message that moved is not reported as failed when only the history line fails', async () => {
  const errors = [];
  const store = createMemoryStore();
  const s = await answered({ store, onError: (error) => errors.push(error.message) });
  store.insertEvent = async () => { throw new Error('no line'); };
  assert.equal((await s.one(s.second.id, 'trash')).status, 200);
  assert.equal((await s.one(s.second.id, 'restore')).status, 200);
  assert.deepEqual(errors, ['no line', 'no line']);
});

test('a draft that is being saved when its message is deleted stays in the conversation', async () => {
  let during;
  const outgoing = { ...createMemoryMail(), saveDraft: async () => { await during(); return { url: 'https://mail.example.com/d/1' }; } };
  const s = await answered({ outgoing });
  during = () => s.one(s.second.id, 'trash');
  assert.equal((await s.call('POST', `${ADA}/drafts`, { text: 'Later' })).status, 201);
  assert.ok((await s.call('GET', ADA)).body.timeline.some((i) => i.kind === 'draft'));
});
