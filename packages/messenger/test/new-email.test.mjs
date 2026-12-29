// Writing first to someone (GemsForge/ui#217), over an in-memory store and mailbox.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMessenger } from '../dist/server.js';
import { STARTED } from '../dist/index.js';
import { createMemoryMailbox, createMemoryStore, createMemoryTemplates } from '../dist/testing.js';

const SITE = 'https://studio.example.com';
const NOOR = '/conversations/email%3Anoor%40example.com';
const later = (ms = 1000) => new Date(Date.now() + ms).toISOString();

function setup({ features, store = createMemoryStore(), ...over } = {}) {
  const [mail, errors, templates] = [[], [], createMemoryTemplates()];
  const messenger = createMessenger({
    store, templates, signIn: () => 'allowed', onError: (e) => errors.push(e),
    features: { newEmails: true, replies: true, trash: true, spam: true, templates: true, notes: true, ...features },
    look: { name: 'Example Studio', contact: { name: 'Robin Example' } },
    outgoing: { async send(email) { mail.push(email); return { sourceRef: `sent:${mail.length}`, threadRef: `thread:${mail.length}` }; } }, ...over,
  });
  const call = async (method, path, body) => {
    const response = await messenger.handle(new Request(`${SITE}/api/messenger${path}`, { method, headers: { origin: SITE }, body: body && JSON.stringify(body) }));
    return { status: response.status, body: await response.json() };
  };
  const preview = (email) => call('POST', '/emails/preview', email);
  /** Checks the email, then sends exactly that. */
  const send = async (over = {}) => {
    const email = { to: 'noor@example.com', subject: 'Your visit', text: 'Hello Noor,\n\nShall we meet on Monday?', ...over };
    const checked = await preview(email);
    return checked.status === 200 ? call('POST', '/emails', { ...email, preview: checked.body.preview }) : checked;
  };
  const from = (more = {}) => messenger.receive({ name: 'Noor Newcomer', email: 'noor@example.com', topic: 'Hours', text: 'Are you open?', channel: 'form', at: '2026-01-05T09:00:00Z', ...more });
  return { store, templates, mail, errors, messenger, call, preview, send, from };
}
const said = (detail) => detail.timeline.filter((item) => item.type !== 'event').map(({ type, text }) => [type, text]);

test('a first email starts a conversation marked Replied, in the company look', async () => {
  const s = setup();
  const answer = await s.send({ to: ' Noor@Example.com ' });
  assert.equal(answer.status, 201);
  const { conversation } = answer.body;
  assert.deepEqual([conversation.key, conversation.name, conversation.status, conversation.topic, conversation.messageCount, conversation.waitingSince], ['email:noor@example.com', 'noor@example.com', 'replied', 'Your visit', 0, null]);
  assert.equal(s.mail.length, 1);
  const [{ to, subject, html, text, threadRef }] = s.mail;
  assert.deepEqual([to, subject, threadRef], ['noor@example.com', 'Your visit', null]);
  assert.match(html, /Example Studio.*Shall we meet on Monday\?.*Robin Example/s);
  assert.match(text, /^Hello Noor,/);
  const { conversations, counts, channels } = (await s.call('GET', '/conversations')).body;
  assert.deepEqual(conversations, [conversation]);
  assert.equal(conversation.previewIsYours, true);
  assert.deepEqual([counts.replied, counts.new, channels, conversation.channels], [1, 0, [], []], 'its own marker is never shown as a source');
  assert.deepEqual(said((await s.call('GET', NOOR)).body), [['reply', 'Hello Noor,\n\nShall we meet on Monday?']], 'the email shows once, as the owner’s');
  assert.equal((await s.call('GET', '/conversations?q=monday')).body.conversations.length, 1, 'and can be found by its words');
});

test('the answer joins the same conversation, and a reply goes in its thread', async () => {
  const s = setup();
  await s.send();
  await s.from({ topic: 'Re: Your visit', text: 'Monday is fine.', channel: 'email', at: later(), sourceRef: 'mail:1', threadRef: 'thread:1' });
  const { conversations } = (await s.call('GET', '/conversations')).body;
  assert.deepEqual(conversations.map(({ key, name, status, messageCount, previewIsYours }) => [key, name, status, messageCount, previewIsYours]), [['email:noor@example.com', 'Noor Newcomer', 'new', 1, false]]);
  assert.deepEqual(said((await s.call('GET', NOOR)).body).map(([type]) => type), ['reply', 'message']);
  await s.call('POST', `${NOOR}/replies`, { text: 'See you then.' });
  assert.deepEqual([s.mail[1].to, s.mail[1].threadRef, s.mail[1].subject], ['noor@example.com', 'thread:1', 'Re: Your visit']);
});

test('with a mailbox, the answer comes in and the sent email is not stored twice', async () => {
  const { mailbox, owner } = createMemoryMailbox();
  const s = setup({ mailbox, store: createMemoryStore(), outgoing: { send: async ({ to, subject, text }) => { const sourceRef = await owner.send({ to, subject, text, at: new Date().toISOString(), threadRef: 'thread:new' }); return { sourceRef, threadRef: 'thread:new' }; } } });
  assert.equal((await s.send()).status, 201);
  await owner.receive({ name: 'Noor Newcomer', email: 'noor@example.com', topic: 'Re: Your visit', text: 'Monday is fine.', threadRef: 'thread:new', at: later() });
  assert.deepEqual(await s.messenger.sync(), { received: 1, sent: 0 });
  const { body } = await s.call('GET', NOOR);
  assert.deepEqual([body.conversation.status, said(body).map(([type]) => type)], ['new', ['reply', 'message']]);
});

test('an email to someone in the list joins their conversation, whatever its status', async () => {
  for (const status of ['new', 'needs-reply', 'replied', 'closed', 'spam']) {
    const s = setup();
    await s.from();
    await s.call('PATCH', `${NOOR}/status`, { status });
    const checked = await s.preview({ to: 'noor@example.com', subject: 'Your visit', text: 'Hello' });
    assert.deepEqual(checked.body.conversation, { key: 'email:noor@example.com', name: 'Noor Newcomer', status }, 'the preview says so first');
    const { body } = await s.send();
    assert.deepEqual([body.conversation.name, body.conversation.status, body.conversation.messageCount], ['Noor Newcomer', 'replied', 1], status);
    assert.equal((await s.store.listMessages({ trashed: false, limit: 9 })).length, 1, 'nothing is added in their name');
    await s.from({ text: 'Thanks', at: later() });
    assert.equal((await s.call('GET', NOOR)).body.conversation.status, 'new', 'their answer is seen, also after spam');
  }
});

test('only one valid address is accepted, and nothing is sent to any other', async () => {
  const s = setup();
  const bad = [undefined, null, '', 'noor', 'noor@example', 7, ['noor@example.com'], 'noor@example.com, eve@example.com', 'noor@example.com;eve@example.com', 'noor@example.com eve@example.com', 'Noor <noor@example.com>',
    'noor@example.com\nBcc: eve@example.com', 'noor@example.com\r\nBcc:eve@example.com', 'noor@example.com\n', '\u0000noor@example.com', 'noor\u200b@example.com', `${'a'.repeat(250)}@example.com`];
  for (const to of bad) {
    for (const path of ['/emails/preview', '/emails']) {
      const answer = await s.call('POST', path, { to, subject: 'Hi', text: 'Hello', preview: 'x' });
      assert.deepEqual([answer.status, answer.body.error], [422, 'Enter one email address.'], JSON.stringify(to));
    }
  }
  assert.equal(s.mail.length, 0);
});

test('a line break in the subject can’t start another header', async () => {
  const s = setup();
  assert.equal((await s.send({ subject: 'Hello\r\nBcc: eve@example.com\nX: 1' })).status, 201);
  assert.equal(s.mail[0].subject, 'Hello Bcc: eve@example.com X: 1');
  assert.deepEqual(Object.keys(s.mail[0]).sort(), ['html', 'subject', 'text', 'threadRef', 'to']);
});

test('replies still go only to the conversation’s own address', async () => {
  const s = setup();
  await s.from();
  await s.call('POST', `${NOOR}/replies`, { text: 'Yes', to: 'eve@example.com' });
  assert.deepEqual(s.mail.map(({ to }) => to), ['noor@example.com']);
  assert.equal((await s.call('POST', '/conversations/email%3Aeve%40example.com/replies', { text: 'Yes' })).status, 404);
});

test('a template fills in what is known, asks for the rest, and can bring its subject', async () => {
  const s = setup();
  const { id } = await s.templates.insertTemplate({ name: 'Welcome', subject: 'Welcome, {{first_name}}', body: 'Hi {{first_name}}, about {{topic}}.', format: 'text', status: 'on', updatedAt: later(0) });
  const asked = await s.preview({ to: 'noor@example.com', template: id });
  assert.deepEqual(asked.body.missing.sort(), ['first_name', 'topic']);
  assert.equal((await s.send({ text: undefined, subject: undefined, template: id })).status, 422, 'not while something is missing');
  const details = { first_name: 'Noor', topic: 'the garden' };
  assert.equal((await s.send({ text: undefined, subject: undefined, template: id, details })).status, 201);
  assert.deepEqual([s.mail[0].subject, (await s.call('GET', NOOR)).body.conversation.preview], ['Welcome, Noor', 'Hi Noor, about the garden.']);
  await s.send({ to: 'omar@example.com', text: undefined, subject: 'My own', template: id, details });
  assert.equal(s.mail[1].subject, 'My own', 'a typed subject wins');
  const bare = await s.templates.insertTemplate({ name: 'Bare', subject: '', body: 'Hi', format: 'text', status: 'on', updatedAt: later(0) });
  assert.deepEqual((await s.preview({ to: 'noor@example.com', template: bare.id })).body, { error: 'Add a subject first.' });
  await s.templates.updateTemplate(id, { status: 'off' });
  assert.equal((await s.preview({ to: 'noor@example.com', template: id, details })).status, 409);
});

test('what the owner started is not taken for the person’s own words', async () => {
  const s = setup();
  const { id } = await s.templates.insertTemplate({ name: 'Quote', subject: 'x', body: 'You wrote: {{message}}', format: 'text', status: 'on', updatedAt: later(0) });
  await s.send();
  assert.deepEqual((await s.call('POST', `${NOOR}/preview`, { template: id })).body.missing, ['message']);
  await s.from({ at: later() });
  assert.match((await s.call('POST', `${NOOR}/preview`, { template: id })).body.text, /You wrote: Are you open\?/);
});

test('nothing goes out that the owner did not see', async () => {
  const s = setup();
  const email = { to: 'noor@example.com', subject: 'Your visit', text: 'Hello' };
  assert.deepEqual((await s.call('POST', '/emails', email)).body, { error: 'Check the email first.' });
  const { preview } = (await s.preview(email)).body;
  for (const change of [{ to: 'eve@example.com' }, { subject: 'Other' }, { text: 'Other' }]) assert.equal((await s.call('POST', '/emails', { ...email, ...change, preview })).status, 409);
  for (const wrong of [{ text: '' }, { subject: ' ' }, { quickReply: 'received', text: undefined }, { kind: 'ack' }, { template: '1' }, { subject: 'x'.repeat(201) }]) assert.equal((await s.preview({ ...email, ...wrong })).status, 422, JSON.stringify(wrong));
  assert.equal(s.mail.length, 0);
});

test('the limit holds, also for many at once, and deleting the conversation gives none back', async () => {
  const s = setup({ settings: { newEmailsPerHour: 3 } });
  const answers = await Promise.all([1, 2, 3, 4, 5].map((n) => s.send({ to: `person${n}@example.com` })));
  assert.deepEqual(answers.map(({ status }) => status).sort(), [201, 201, 201, 429, 429]);
  assert.equal(s.mail.length, 3);
  for (const { key } of (await s.call('GET', '/conversations')).body.conversations) {
    await s.call('POST', `/conversations/${encodeURIComponent(key)}/trash`, {});
    await s.call('DELETE', `/conversations/${encodeURIComponent(key)}?trash=1`);
  }
  const refused = await s.send();
  assert.deepEqual([refused.status, refused.body.error], [429, 'Nothing was sent. This site sends up to 3 new emails an hour. Try again later.']);
  await s.from();
  assert.equal((await s.call('POST', `${NOOR}/replies`, { text: 'Yes' })).status, 201, 'replies are not limited');
});

test('the limit is 20 unless the site changes it, and is over after an hour', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-01-05T09:00:00Z') });
  const s = setup();
  for (let n = 1; n <= 20; n++) assert.equal((await s.send({ to: `person${n}@example.com` })).status, 201);
  assert.equal((await s.send()).status, 429);
  t.mock.timers.tick(3_600_001);
  assert.equal((await s.send()).status, 201);
});

test('a failed send says so and leaves no conversation', async () => {
  const s = setup({ outgoing: { send: async () => { throw new Error('down'); } } });
  const answer = await s.send();
  assert.deepEqual([answer.status, answer.body.error, s.errors.length], [502, 'The email wasn’t sent. Please try again.', 1]);
  assert.deepEqual((await s.call('GET', '/conversations')).body.conversations, []);
  const off = setup({ emailConnected: () => false });
  assert.deepEqual([(await off.send()).status, off.mail.length], [409, 0]);
});

test('an email that was sent but not stored says not to send it again, and still shows when half of it was', async () => {
  const store = createMemoryStore();
  const s = setup({ store: { ...store, insertReply: async () => { throw new Error('disk'); } } });
  const answer = await s.send();
  assert.deepEqual([answer.status, s.mail.length], [500, 1]);
  assert.match(answer.body.error, /was sent.*Don’t send it again/);
  assert.deepEqual(said((await s.call('GET', NOOR)).body), [['reply', 'Hello Noor,\n\nShall we meet on Monday?']]);
});

test('what they write while the email is being sent is still owed an answer', async () => {
  for (const known of [false, true]) {
    const s = setup({ outgoing: { send: async () => { await s.from({ text: 'By the way', at: new Date().toISOString() }); } } });
    if (known) await s.from();
    const { body } = await s.send();
    assert.deepEqual([body.conversation.status, body.conversation.newCount], ['new', 1], `known: ${known}`);
  }
});

test('someone whose messages are in the trash gets a new conversation, and the old one can come back', async () => {
  const s = setup();
  await s.from();
  await s.call('PATCH', `${NOOR}/status`, { status: 'spam' });
  await s.call('POST', `${NOOR}/trash`, {});
  assert.equal((await s.preview({ to: 'noor@example.com', subject: 'Hi', text: 'Hi' })).body.conversation, null);
  const { body } = await s.send();
  assert.deepEqual([body.conversation.name, body.conversation.status], ['Noor Newcomer', 'replied']);
  await s.call('POST', `${NOOR}/restore`, {});
  const back = (await s.call('GET', NOOR)).body;
  assert.deepEqual([back.conversation.status, back.conversation.previewIsYours, said(back)], ['replied', true, [['message', 'Are you open?'], ['reply', 'Hello Noor,\n\nShall we meet on Monday?']]]);
});

test('the place of a started conversation can’t be moved by itself, and stays when their answer goes', async () => {
  const s = setup();
  await s.send();
  const [place] = await s.store.listMessages({ trashed: false, limit: 1 });
  assert.equal(place.channel, STARTED);
  assert.equal((await s.call('POST', `${NOOR}/messages/${place.id}/trash`, {})).status, 404);
  const answer = await s.from({ at: later() });
  const { body } = await s.call('POST', `${NOOR}/messages/${answer.id}/trash`, {});
  assert.deepEqual([body.conversation.status, body.conversation.messageCount], ['replied', 0]);
  assert.deepEqual(said((await s.call('GET', NOOR)).body).map(([type]) => type), ['reply']);
  await assert.rejects(s.messenger.receive({ name: 'x', text: 'x', channel: STARTED }), /channel/);
});

test('it is off until the site turns it on, and a site that forgot a part is told so', async () => {
  const s = setup({ features: { newEmails: false } });
  for (const path of ['/emails', '/emails/preview']) assert.equal((await s.call('POST', path, { to: 'noor@example.com', subject: 'Hi', text: 'Hi' })).status, 403);
  assert.equal(s.mail.length, 0);
  assert.throws(() => setup({ outgoing: undefined, features: { replies: false } }), /outgoing/);
  assert.throws(() => setup({ store: { ...createMemoryStore(), newEmails: undefined } }), /the store needs `newEmails`/);
});
