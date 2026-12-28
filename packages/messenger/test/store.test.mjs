// The shared storage tests, run against the in-memory store. A site runs the same list against its own store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryMail, createMemoryMailbox, createMemoryStore, createMemoryTemplates, draftTests, fileTests, mailboxTests, storeTests, templateStoreTests } from '../dist/testing.js';

for (const { name, run } of storeTests(createMemoryStore)) test(name, run);
for (const { name, run } of templateStoreTests(createMemoryTemplates)) test(name, run);
for (const { name, run } of mailboxTests(createMemoryMailbox)) test(name, run);
for (const { name, run } of mailboxTests(() => createMemoryMailbox({ pageSize: 1 }))) test(`${name} (one at a time)`, run);
const mailbox = (mail = createMemoryMail()) => ({ mail, sent: () => mail.sent, drafts: () => mail.drafts });
for (const { name, run } of draftTests(() => mailbox())) test(name, run);
for (const { name, run } of fileTests(() => mailbox())) test(name, run);

test('the shared tests catch a mail or a mailbox that loses files', async () => {
  const broken = {
    'sends each file as it is': (mail) => ({ ...mail, send: ({ files, ...email }) => mail.send({ ...email, files: files?.map((file) => ({ ...file, bytes: file.bytes.map((byte) => byte & 127) })) }) }),
    'saves each file with a draft': (mail) => ({ ...mail, saveDraft: ({ files: _, ...email }) => mail.saveDraft(email) }),
  };
  for (const [rule, damage] of Object.entries(broken)) await assert.rejects(fileTests(() => mailbox(damage(createMemoryMail()))).find(({ name }) => name.endsWith(rule)).run(), undefined, rule);
  const reading = (damage) => mailboxTests(() => { const { mailbox: box, owner } = createMemoryMailbox(); return { mailbox: { ...box, ...damage(box) }, owner }; }).find(({ name }) => /which files/.test(name)).run();
  await reading(() => ({}));
  for (const damage of [(box) => ({ readFile: (ref) => box.readFile(ref, '1') }), (box) => ({ readFile: (...asked) => box.readFile(...asked).catch(() => null) }), () => ({ readFile: async () => new Uint8Array(3) })]) await assert.rejects(reading(damage));
  assert.equal(mailboxTests(createMemoryMailbox, { files: false }).some(({ name }) => /files/.test(name)), false);
});

test('the shared tests catch a mailbox that breaks a rule', async () => {
  const broken = {
    'saves a new email as it was written, and sends nothing': (mail) => ({ ...mail, saveDraft: async (email) => { await mail.send(email); return mail.saveDraft(email); } }),
    'saves an answer in its email thread': (mail) => ({ ...mail, saveDraft: (email) => mail.saveDraft({ ...email, threadRef: null }) }),
    // The same rule, broken another way.
    'saves an answer in its email thread ': (mail) => ({ ...mail, saveDraft: async (email) => { if (email.threadRef) await mail.send(email); return mail.saveDraft(email); } }),
    'gives each draft its own link': (mail) => ({ ...mail, saveDraft: async () => ({ url: 'https://mail.example.com/drafts' }) }),
  };
  for (const [rule, damage] of Object.entries(broken)) {
    const found = draftTests(() => mailbox(damage(createMemoryMail()))).find(({ name }) => name.endsWith(rule.trim()));
    await assert.rejects(found.run(), undefined, rule);
  }
});

test('the shared tests catch a mailbox whose labels go wrong', async () => {
  const broken = {
    'reports a change the owner makes in the mailbox': (box) => ({ changes: async (since) => (since ? { ...(await box.changes(since)), emails: [] } : box.changes(since)) }),
    'changes labels in the mailbox, and reports that too': () => ({ changeLabels: async () => {} }),
    'keeps a label the owner put on meanwhile': (box) => ({ changeLabels: async (refs, { add }) => { const now = await box.readLabels(refs); await box.changeLabels(refs, { add, remove: now.flatMap((row) => row.labels).filter((id) => !add.includes(id)) }); } }),
    'throws when the mailbox does not answer, and works again after': (box) => ({ changeLabels: (...change) => box.changeLabels(...change).catch(() => {}) }),
    'reports email the owner sent, once, and never a draft': (box) => ({ changes: async (since) => ({ ...(await box.changes(since)), sent: [] }) }),
    'reports an email that is archived, deleted, brought back or moved to another tab': (box) => ({ changes: async (since) => { const page = await box.changes(since); return { ...page, emails: page.emails.filter((email) => email.place === 'inbox') }; } }),
    'finds what the owner answered in a thread, and never a draft': () => ({ answers: async () => [] }),
    'starts with the oldest email, received or sent': (box) => ({ changes: async (since) => { const all = []; for (let at = null, page; !page || page.more; at = page.cursor) { page = await box.changes(at); all.unshift(page); } const i = Number(since ?? 0); return { ...all[i], cursor: String(i + 1), more: i + 1 < all.length }; } }),
    'starts again, and says so, when it forgot what changed': (box) => ({ changes: async (since) => ({ ...(await box.changes(since)), restarted: false }) }),
  };
  for (const [rule, damage] of Object.entries(broken)) {
    const found = mailboxTests(() => { const { mailbox: box, owner } = createMemoryMailbox({ pageSize: 1 }); return { mailbox: { ...box, ...damage(box) }, owner }; }).find(({ name }) => name.endsWith(rule));
    await assert.rejects(found.run(), undefined, rule);
  }
});

test('the shared tests catch a template store that breaks a rule', async () => {
  const broken = [(store) => ({ ...store, updateTemplate: async () => {} }), (store) => ({ ...store, deleteTemplate: async () => {} })];
  for (const damage of broken) {
    const failed = await Promise.all(templateStoreTests(() => damage(createMemoryTemplates())).map(({ run }) => run().then(() => 0, () => 1)));
    assert.ok(failed.includes(1));
  }
});

test('the shared tests catch a store that breaks a rule', async () => {
  const broken = {
    'keeps the status closed': (store) => ({ ...store, setStatus: async () => {} }),
    'moves messages to the trash and back': (store) => ({ ...store, setDeleted: async () => {} }),
    'never stores the same email twice': (store) => ({ ...store, insertMessage: (m) => store.insertMessage({ ...m, sourceRef: null }) }),
    'keeps the link to a saved draft': (store) => ({ ...store, insertEvent: (e) => store.insertEvent({ ...e, kind: 'note' }) }),
    'gives replies and events to another message, and keeps them when the first is deleted': (store) => ({ ...store, moveHistory: async () => {} }),
    'never stores a deleted email again': (store) => { let gone = false; return { ...store, deleteMessages: async (ids) => { gone = true; await store.deleteMessages(ids); }, insertMessage: (m) => store.insertMessage(gone ? { ...m, sourceRef: null } : m) }; },
    'takes a deleted label off every message': (store) => ({ ...store, labels: { ...store.labels, listLabels: async () => [], deleteLabels: async () => {} } }),
    'changes the labels of the messages it is given, and nothing else': (store) => ({ ...store, labels: { ...store.labels, changeLabels: async () => {} } }),
    'handles more than 100 labels at once': (store) => ({ ...store, labels: { ...store.labels, saveLabels: async (labels) => { if (labels.length > 50) throw new Error('too many SQL variables'); await store.labels.saveLabels(labels); } } }),
    'finds messages by where they came from': (store) => ({ ...store, labels: { ...store.labels, findBySource: async () => [] } }),
    'keeps the channel of a conversation the owner started': (store) => ({ ...store, insertMessage: (m) => store.insertMessage({ ...m, channel: 'form' }) }),
    'keeps the details of the files that came with a message, and where they are': (store) => ({ ...store, findMessages: async (...asked) => (await store.findMessages(...asked)).map(({ sourceRef: _, ...row }) => row) }),
    'keeps the details of the files that went with a reply': (store) => ({ ...store, insertReply: ({ files: _, ...row }) => store.insertReply(row) }),
    'counts new emails up to the limit, and forgets old ones': (store) => ({ ...store, newEmails: { claim: async () => true } }),
    'never counts past the limit when many new emails come at once': (store) => { let count = 0; return { ...store, newEmails: { claim: async (_at, _since, limit) => { const before = count; await null; count = before + 1; return before < limit; } } }; },
    'deletes a message with its replies and events, and nothing else': (store) => ({ ...store, listReplies: async () => [] }),
  };
  for (const [rule, damage] of Object.entries(broken)) {
    const found = storeTests(() => damage(createMemoryStore())).find(({ name }) => name.endsWith(rule));
    await assert.rejects(found.run(), undefined, rule);
  }
});

test('a site can leave out what its tables do not hold', () => {
  const names = (support) => storeTests(createMemoryStore, support).map(({ name }) => name).join('\n');
  assert.match(names(), /phone number/);
  assert.doesNotMatch(names({ phoneContacts: false }), /phone number/);
  assert.doesNotMatch(names({ sourceRefs: false }), /same email twice/);
  assert.doesNotMatch(names({ spam: false }), /status spam/);
  assert.doesNotMatch(names({ drafts: false }), /draft/);
  assert.match(names(), /label/);
  assert.doesNotMatch(names({ labels: false }), /label/);
  assert.match(names(), /new emails/);
  assert.doesNotMatch(names({ newEmails: false }), /new emails|owner started/);
  assert.match(names(), /files/);
  assert.doesNotMatch(names({ files: false }), /files/);
});
