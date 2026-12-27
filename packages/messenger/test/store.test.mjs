// The shared storage tests, run against the in-memory store. A site runs the same list against its own store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryMail, createMemoryStore, createMemoryTemplates, draftTests, storeTests, templateStoreTests } from '../dist/testing.js';

for (const { name, run } of storeTests(createMemoryStore)) test(name, run);
for (const { name, run } of templateStoreTests(createMemoryTemplates)) test(name, run);
const mailbox = (mail = createMemoryMail()) => ({ mail, sent: () => mail.sent, drafts: () => mail.drafts });
for (const { name, run } of draftTests(() => mailbox())) test(name, run);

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
});
