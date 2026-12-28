/** `@gemsforge/messenger/testing`: in-memory adapters, and the tests every site runs against its own. */
import { conversationKey, contactKey, isWebLink } from './rules.js';
import type { ContactRef, MessengerStore, NewMessage, NewReply, NewTemplate, OutgoingEmail, OutgoingMail, StoredEvent, StoredMessage, StoredReply, StoredTemplate, TemplateStore } from './types.js';

/** A store that keeps everything in memory, for tests and demos. Rows are copied, so callers can't change them by accident. */
export function createMemoryStore(): MessengerStore {
  let messages: StoredMessage[] = [];
  let replies: StoredReply[] = [];
  let events: StoredEvent[] = [];
  const refs = new Set<string>();
  let next = 0;
  const id = (): string => String(++next).padStart(6, '0');
  const seen = (kind: string, ref: string | null): boolean => {
    if (ref === null) return false;
    if (refs.has(`${kind}:${ref}`)) return true;
    refs.add(`${kind}:${ref}`);
    return false;
  };
  const inTrash = (trashed: boolean) => (row: StoredMessage) => (row.deletedAt !== null) === trashed;
  const update = (ids: string[], patch: Partial<StoredMessage>): void => {
    messages = messages.map((row) => (ids.includes(row.id) ? { ...row, ...patch } : row));
  };
  return {
    async listMessages({ trashed, limit, deletedBefore }) {
      return messages.filter(inTrash(trashed)).filter((row) => !deletedBefore || (row.deletedAt ?? '') < deletedBefore)
        .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.id < b.id ? 1 : -1)).slice(0, limit).map((row) => ({ ...row }));
    },
    async findMessages(contact, { trashed }) {
      return messages.filter(inTrash(trashed)).filter((row) => conversationKey(row) === contactKey(contact)).map((row) => ({ ...row }));
    },
    async latestReplies({ trashed }) {
      const live = new Set(messages.filter(inTrash(trashed)).map((row) => row.id));
      const latest = new Map<string, string>();
      for (const row of replies) if (live.has(row.messageId) && row.at > (latest.get(row.messageId) ?? '')) latest.set(row.messageId, row.at);
      return [...latest].map(([messageId, at]) => ({ messageId, at }));
    },
    async listReplies(messageIds) { return replies.filter((row) => messageIds.includes(row.messageId)).map((row) => ({ ...row })); },
    async listEvents(messageIds) { return events.filter((row) => messageIds.includes(row.messageId)).map((row) => ({ ...row })); },
    async insertMessage({ sourceRef, ...message }) {
      if (seen('message', sourceRef)) return null;
      const row: StoredMessage = { ...message, id: id(), nextAction: '', deletedAt: null };
      messages.push(row);
      return { ...row };
    },
    async insertReply({ sourceRef, ...reply }) {
      if (seen('reply', sourceRef)) return null;
      const row: StoredReply = { ...reply, id: id() };
      replies.push(row);
      return { ...row };
    },
    async insertEvent(event) {
      const row: StoredEvent = { ...event, id: id() };
      events.push(row);
      return { ...row };
    },
    async setStatus(ids, status) { update(ids, { status }); },
    async setNextAction(ids, nextAction) { update(ids, { nextAction }); },
    async setDeleted(ids, deletedAt) { update(ids, { deletedAt }); },
    async moveHistory(fromIds, messageId) {
      const move = <T extends { messageId: string }>(row: T): T => (fromIds.includes(row.messageId) ? { ...row, messageId } : row);
      replies = replies.map(move);
      events = events.map(move);
    },
    async deleteMessages(ids) {
      messages = messages.filter((row) => !ids.includes(row.id));
      replies = replies.filter((row) => !ids.includes(row.messageId));
      events = events.filter((row) => !ids.includes(row.messageId));
    },
  };
}

/** Templates kept in memory, for tests and demos. */
export function createMemoryTemplates(): TemplateStore {
  let rows: StoredTemplate[] = [];
  let next = 0;
  return {
    async listTemplates() { return rows.map((row) => ({ ...row })); },
    async insertTemplate(template) {
      const row = { ...template, id: String(++next) };
      rows.push(row);
      return { ...row };
    },
    async updateTemplate(id, change) { rows = rows.map((row) => (row.id === id ? { ...row, ...change } : row)); },
    async deleteTemplate(id) { rows = rows.filter((row) => row.id !== id); },
  };
}

/** An email service kept in memory, for tests and demos. Nothing leaves it. */
export interface MemoryMail extends Required<OutgoingMail> {
  sent: OutgoingEmail[];
  drafts: OutgoingEmail[];
}
export function createMemoryMail(): MemoryMail {
  const sent: OutgoingEmail[] = [];
  const drafts: OutgoingEmail[] = [];
  return {
    sent,
    drafts,
    async send(email) {
      sent.push({ ...email });
      return { sourceRef: `sent:${sent.length}`, threadRef: email.threadRef ?? `thread:sent:${sent.length}` };
    },
    async saveDraft(email) {
      drafts.push({ ...email });
      return { url: `https://mail.example.com/drafts/${drafts.length}` };
    },
  };
}

/** What a site's tables can hold. Turn one off only when the site leaves the matching feature off. */
export interface StoreSupport {
  /** Messages with a phone number and no email. */
  phoneContacts: boolean;
  /** `sourceRef` on messages and replies. Needed for `messenger.sync()`. */
  sourceRefs: boolean;
  /** `threadRef` on messages and replies. */
  threadRefs: boolean;
  nextActions: boolean;
  trash: boolean;
  spam: boolean;
  /** History lines of the kind `draft`. Needed when the site's mail has `saveDraft`. */
  drafts: boolean;
}

export interface StoreTest {
  name: string;
  run: () => Promise<void>;
}

function same(actual: unknown, expected: unknown, what: string): void {
  const [a, b] = [JSON.stringify(actual), JSON.stringify(expected)];
  if (a !== b) throw new Error(`${what}: expected ${b}, got ${a}`);
}

const TIMES = ['2026-01-05T09:00:00.000Z', '2026-01-06T09:00:00.000Z', '2026-01-07T09:00:00.000Z'] as const;
const example = (over: Partial<NewMessage> = {}): NewMessage => ({
  at: TIMES[0], name: 'Ada Example', email: 'ada@example.com', phone: null, topic: 'Question', text: 'Hello, is this right?', channel: 'form', status: 'new',
  sourceRef: null, threadRef: null, ...over,
});

/**
 * Tests for a site's store, for any test runner:
 *
 * ```js
 * for (const { name, run } of storeTests(() => createMyStore(emptyDatabase()))) test(name, run);
 * ```
 *
 * `createStore` must return an empty store each time. Never point it at real data.
 */
export function storeTests(createStore: () => MessengerStore | Promise<MessengerStore>, support: Partial<StoreSupport> = {}): StoreTest[] {
  const can: StoreSupport = { phoneContacts: true, sourceRefs: true, threadRefs: true, nextActions: true, trash: true, spam: true, drafts: true, ...support };
  const tests: StoreTest[] = [];
  const add = (name: string, body: (store: MessengerStore) => Promise<void>): void => {
    tests.push({ name: `messenger store: ${name}`, run: async () => body(await createStore()) });
  };
  const insert = async (store: MessengerStore, over?: Partial<NewMessage>): Promise<StoredMessage> => {
    const row = await store.insertMessage(example(over));
    if (!row) throw new Error('insertMessage returned null for a message that was not stored before');
    return row;
  };
  const all = (store: MessengerStore, trashed = false): Promise<StoredMessage[]> => store.listMessages({ trashed, limit: 50 });
  const found = async (store: MessengerStore, contact: ContactRef, trashed = false): Promise<string[]> =>
    (await store.findMessages(contact, { trashed })).filter((row) => conversationKey(row) === contactKey(contact)).map((row) => row.id).sort();

  add('starts empty', async (store) => {
    same(await all(store), [], 'messages');
    same(await store.latestReplies({ trashed: false }), [], 'replies');
  });
  add('returns a message as it was stored', async (store) => {
    const saved = await insert(store);
    const [row] = await all(store);
    for (const from of [saved, row!]) {
      const { at, name, email, phone, topic, text, status, nextAction, deletedAt } = from;
      same({ at, name, email, phone, topic, text, status, nextAction, deletedAt },
        { at: TIMES[0], name: 'Ada Example', email: 'ada@example.com', phone: null, topic: 'Question', text: 'Hello, is this right?', status: 'new', nextAction: '', deletedAt: null }, 'message');
      same([typeof from.id, typeof from.channel], ['string', 'string'], 'id and channel types');
    }
    same(row!.id, saved.id, 'id');
  });
  add('lists newest first and keeps to the limit', async (store) => {
    const second = await insert(store, { at: TIMES[1] });
    await insert(store, { at: TIMES[0] });
    const third = await insert(store, { at: TIMES[2] });
    same((await store.listMessages({ trashed: false, limit: 2 })).map((row) => row.id), [third.id, second.id], 'order');
  });
  add('finds every message from one address, however it was typed', async (store) => {
    const first = await insert(store);
    const second = await insert(store, { at: TIMES[1], email: ' Ada@Example.com ' });
    await insert(store, { email: 'grace@example.com' });
    same(await found(store, { by: 'email', value: 'ada@example.com' }), [first.id, second.id].sort(), 'messages');
  });
  add('finds one message by its id', async (store) => {
    const row = await insert(store, can.phoneContacts ? { email: null } : {});
    same((await store.findMessages({ by: 'message', value: row.id }, { trashed: false })).map((r) => r.id), [row.id], 'message');
  });
  if (can.phoneContacts) {
    add('finds every message from one phone number, however it was typed', async (store) => {
      const first = await insert(store, { email: null, phone: '(555) 010-0123' });
      const second = await insert(store, { email: null, phone: '555.010.0123' });
      await insert(store, { email: null, phone: '555 010 0199' });
      same(await found(store, { by: 'phone', value: '5550100123' }), [first.id, second.id].sort(), 'messages');
    });
  }
  for (const status of ['needs-reply', 'replied', 'closed', 'new', ...(can.spam ? ['spam' as const] : [])] as const) {
    add(`keeps the status ${status}`, async (store) => {
      const row = await insert(store, { status: status === 'new' ? 'closed' : 'new' });
      const other = await insert(store, { email: 'grace@example.com', status: 'new' });
      await store.setStatus([row.id], status);
      const rows = await all(store);
      same(rows.find((r) => r.id === row.id)?.status, status, 'status');
      same(rows.find((r) => r.id === other.id)?.status, 'new', 'another message');
    });
  }
  add('handles more than 100 messages at once', async (store) => {
    const rows: StoredMessage[] = [];
    for (let i = 0; i < 120; i++) rows.push(await insert(store));
    const every = rows.map((row) => row.id);
    await store.setStatus(every, 'closed');
    same((await store.listMessages({ trashed: false, limit: 200 })).filter((row) => row.status === 'closed').length, 120, 'closed messages');
    same([(await store.listReplies(every)).length, (await store.listEvents(every)).length], [0, 0], 'replies and events');
  });
  add('keeps replies and says when each message was last answered', async (store) => {
    const row = await insert(store);
    const reply = { messageId: row.id, to: 'ada@example.com', subject: 'Re: Question', text: 'Yes.', sourceRef: null, threadRef: null };
    await store.insertReply({ ...reply, at: TIMES[2], kind: 'reply' });
    await store.insertReply({ ...reply, at: TIMES[1], kind: 'ack' });
    const saved = (await store.listReplies([row.id])).sort((a, b) => (a.at < b.at ? -1 : 1)).map(({ at, kind, messageId, subject, text, to }) => ({ at, kind, messageId, subject, text, to }));
    same(saved, [
      { at: TIMES[1], kind: 'ack', messageId: row.id, subject: 'Re: Question', text: 'Yes.', to: 'ada@example.com' },
      { at: TIMES[2], kind: 'reply', messageId: row.id, subject: 'Re: Question', text: 'Yes.', to: 'ada@example.com' },
    ], 'replies');
    same((await store.latestReplies({ trashed: false })).map(({ messageId, at }) => [messageId, at]), [[row.id, TIMES[2]]], 'latest reply');
  });
  add('keeps notes and history', async (store) => {
    const row = await insert(store);
    await store.insertEvent({ messageId: row.id, at: TIMES[1], kind: 'note', text: 'Call after 3' });
    await store.insertEvent({ messageId: row.id, at: TIMES[2], kind: 'status', text: 'New → Closed (set by you)' });
    const saved = (await store.listEvents([row.id])).sort((a, b) => (a.at < b.at ? -1 : 1)).map(({ at, kind, text }) => [at, kind, text]);
    same(saved, [[TIMES[1], 'note', 'Call after 3'], [TIMES[2], 'status', 'New → Closed (set by you)']], 'events');
  });
  if (can.drafts) {
    add('keeps the link to a saved draft', async (store) => {
      const row = await insert(store);
      const url = 'https://mail.example.com/mail/u/0/?authuser=owner%40example.com#drafts/abc123';
      await store.insertEvent({ messageId: row.id, at: TIMES[1], kind: 'draft', text: url });
      same((await store.listEvents([row.id])).map(({ at, kind, text }) => [at, kind, text]), [[TIMES[1], 'draft', url]], 'events');
    });
  }
  if (can.nextActions) {
    add('sets and clears the next action', async (store) => {
      const row = await insert(store);
      await store.setNextAction([row.id], 'Send the quote');
      same((await all(store))[0]?.nextAction, 'Send the quote', 'next action');
      await store.setNextAction([row.id], '');
      same((await all(store))[0]?.nextAction, '', 'cleared next action');
    });
  }
  if (can.sourceRefs) {
    add('never stores the same email twice', async (store) => {
      const row = await insert(store, { sourceRef: 'mail:1' });
      same(await store.insertMessage(example({ sourceRef: 'mail:1' })), null, 'second message');
      const reply = { messageId: row.id, at: TIMES[1], kind: 'reply' as const, to: 'ada@example.com', subject: 'Re: Question', text: 'Yes.', sourceRef: 'mail:2', threadRef: null };
      await store.insertReply(reply);
      same(await store.insertReply(reply), null, 'second reply');
      same([(await all(store)).length, (await store.listReplies([row.id])).length], [1, 1], 'stored rows');
    });
  }
  if (can.threadRefs) {
    add('keeps the email thread', async (store) => {
      const row = await insert(store, { threadRef: 'thread:1' });
      await store.insertReply({ messageId: row.id, at: TIMES[1], kind: 'reply', to: 'ada@example.com', subject: 'Re: Question', text: 'Yes.', sourceRef: null, threadRef: 'thread:1' });
      same([(await all(store))[0]?.threadRef, (await store.listReplies([row.id]))[0]?.threadRef], ['thread:1', 'thread:1'], 'threads');
    });
  }
  if (can.trash) {
    add('moves messages to the trash and back', async (store) => {
      const row = await insert(store);
      await store.insertReply({ messageId: row.id, at: TIMES[1], kind: 'reply', to: 'ada@example.com', subject: 'Re: Question', text: 'Yes.', sourceRef: null, threadRef: null });
      const contact: ContactRef = { by: 'email', value: 'ada@example.com' };
      await store.setDeleted([row.id], TIMES[2]);
      same([await found(store, contact), await found(store, contact, true)], [[], [row.id]], 'while in the trash');
      same([(await all(store)).length, (await all(store, true))[0]?.deletedAt], [0, TIMES[2]], 'lists while in the trash');
      same([(await store.latestReplies({ trashed: false })).length, (await store.latestReplies({ trashed: true })).length], [0, 1], 'replies while in the trash');
      await store.setDeleted([row.id], null);
      same([await found(store, contact), await found(store, contact, true)], [[row.id], []], 'after restoring');
    });
    add('lists only what was trashed before a time', async (store) => {
      const [older, newer] = [await insert(store), await insert(store)];
      await store.setDeleted([older.id], TIMES[0]);
      await store.setDeleted([newer.id], TIMES[2]);
      same((await store.listMessages({ trashed: true, limit: 50, deletedBefore: TIMES[1] })).map((row) => row.id), [older.id], 'messages');
    });
    add('gives replies and events to another message, and keeps them when the first is deleted', async (store) => {
      const [gone, kept, other] = [await insert(store), await insert(store, { at: TIMES[1] }), await insert(store, { email: 'grace@example.com' })];
      for (const row of [gone, other]) {
        await store.insertReply({ messageId: row.id, at: TIMES[2], kind: 'reply', to: 'ada@example.com', subject: 'Re: Question', text: 'Yes.', sourceRef: null, threadRef: null });
        await store.insertEvent({ messageId: row.id, at: TIMES[2], kind: 'note', text: 'Note' });
      }
      await store.moveHistory([gone.id], kept.id);
      const held = async (id: string): Promise<number[]> => [(await store.listReplies([id])).length, (await store.listEvents([id])).length];
      same([await held(gone.id), await held(kept.id), await held(other.id)], [[0, 0], [1, 1], [1, 1]], 'replies and events');
      same((await store.latestReplies({ trashed: false })).map((row) => row.messageId).sort(), [kept.id, other.id].sort(), 'latest replies');
      await store.setDeleted([gone.id], TIMES[2]);
      await store.deleteMessages([gone.id]);
      same(await held(kept.id), [1, 1], 'replies and events after deleting');
    });
    if (can.sourceRefs) {
      add('never stores a deleted email again', async (store) => {
        const row = await insert(store, { sourceRef: 'mail:1' });
        await store.setDeleted([row.id], TIMES[2]);
        same(await store.insertMessage(example({ sourceRef: 'mail:1' })), null, 'the email while it is in the trash');
        await store.deleteMessages([row.id]);
        same(await store.insertMessage(example({ sourceRef: 'mail:1' })), null, 'the email after it was deleted');
        same([(await all(store)).length, (await all(store, true)).length], [0, 0], 'stored rows');
      });
      add('never stores a deleted reply again', async (store) => {
        const [gone, kept] = [await insert(store), await insert(store)];
        const sent = (messageId: string): NewReply => ({ messageId, at: TIMES[1], kind: 'reply', to: 'ada@example.com', subject: 'Re: Question', text: 'Yes.', sourceRef: 'mail:sent-1', threadRef: null });
        await store.insertReply(sent(gone.id));
        await store.deleteMessages([gone.id]);
        same(await store.insertReply(sent(kept.id)), null, 'the reply after it was deleted');
        same((await store.listReplies([kept.id])).length, 0, 'stored replies');
      });
    }
    add('deletes a message with its replies and events, and nothing else', async (store) => {
      const [gone, kept] = [await insert(store), await insert(store)];
      for (const row of [gone, kept]) {
        await store.insertReply({ messageId: row.id, at: TIMES[1], kind: 'reply', to: 'ada@example.com', subject: 'Re: Question', text: 'Yes.', sourceRef: null, threadRef: null });
        await store.insertEvent({ messageId: row.id, at: TIMES[1], kind: 'note', text: 'Note' });
      }
      await store.deleteMessages([gone.id]);
      same((await all(store)).map((row) => row.id), [kept.id], 'messages');
      same([(await store.listReplies([gone.id])).length, (await store.listEvents([gone.id])).length], [0, 0], 'deleted replies and events');
      same([(await store.listReplies([kept.id])).length, (await store.listEvents([kept.id])).length], [1, 1], 'kept replies and events');
    });
  }
  return tests;
}

/** Tests for a site's template store, run the same way as `storeTests`. `createStore` must return an empty store each time. */
export function templateStoreTests(createStore: () => TemplateStore | Promise<TemplateStore>): StoreTest[] {
  const template = (over: Partial<NewTemplate> = {}): NewTemplate => ({
    name: 'Thank you', subject: 'Thank you, {{first_name}}', body: '<p>Hi {{first_name}},</p>\n<p>“Thanks” & more</p>', format: 'html', status: 'off', updatedAt: TIMES[0], ...over,
  });
  const values = ({ name, subject, body, format, status, updatedAt }: NewTemplate): unknown[] => [name, subject, body, format, status, updatedAt];
  const tests: [string, (store: TemplateStore) => Promise<void>][] = [
    ['starts empty', async (store) => same(await store.listTemplates(), [], 'templates')],
    ['returns a template as it was stored', async (store) => {
      for (const format of ['text', 'html', 'page'] as const) {
        const saved = await store.insertTemplate(template({ format }));
        const row = (await store.listTemplates()).find((each) => each.id === saved.id);
        for (const from of [saved, row]) same(from && values(from), values(template({ format })), `${format} template`);
        same(typeof saved.id, 'string', 'id type');
      }
    }],
    ['changes only the parts it is given, on one template', async (store) => {
      const [first, second] = [await store.insertTemplate(template()), await store.insertTemplate(template())];
      same(first.id === second.id, false, 'the same id twice');
      for (const status of ['on', 'archived', 'off'] as const) {
        await store.updateTemplate(first.id, { status, updatedAt: TIMES[1] });
        const rows = await store.listTemplates();
        same(values(rows.find((row) => row.id === first.id)!), values(template({ status, updatedAt: TIMES[1] })), 'changed template');
        same(values(rows.find((row) => row.id === second.id)!), values(template()), 'another template');
      }
      await store.updateTemplate(first.id, { name: 'Welcome', subject: '', body: 'Hi', format: 'text' });
      same(values((await store.listTemplates()).find((row) => row.id === first.id)!), ['Welcome', '', 'Hi', 'text', 'off', TIMES[1]], 'new words');
    }],
    ['deletes one template', async (store) => {
      const [gone, kept] = [await store.insertTemplate(template()), await store.insertTemplate(template())];
      await store.deleteTemplate(gone.id);
      same((await store.listTemplates()).map((row) => row.id), [kept.id], 'templates');
    }],
  ];
  return tests.map(([name, run]) => ({ name: `messenger templates: ${name}`, run: async () => run(await createStore()) }));
}

/** A site's mail over a stand-in for its email service, and what that stand-in got. */
export interface TestMailbox {
  mail: OutgoingMail;
  sent(): OutgoingEmail[] | Promise<OutgoingEmail[]>;
  drafts(): OutgoingEmail[] | Promise<OutgoingEmail[]>;
}

/**
 * Tests for a site's `saveDraft`, run the same way as `storeTests`. `createMailbox` must return an empty mailbox each time.
 * Use a stand-in for the email service, never the owner's real mailbox.
 */
export function draftTests(createMailbox: () => TestMailbox | Promise<TestMailbox>): StoreTest[] {
  const email = (over: Partial<OutgoingEmail> = {}): OutgoingEmail => ({
    to: 'ada@example.com', subject: 'Re: Zoë’s question', text: 'Hi Ada,\n\nYes – “four” & more.', html: '<p>Hi Ada,</p><p>Yes – “four” &amp; more.</p>', threadRef: null, ...over,
  });
  const values = ({ to, subject, text, html, threadRef }: OutgoingEmail): unknown[] => [to, subject, text.replace(/\r\n/g, '\n').trim(), html.trim(), threadRef];
  const save = async ({ mail }: TestMailbox, draft: OutgoingEmail): Promise<string> => {
    if (!mail.saveDraft) throw new Error('This mail has no saveDraft.');
    const { url } = await mail.saveDraft(draft);
    same(isWebLink(url), true, `an https link, for ${url}`);
    return url;
  };
  const tests: [string, (box: TestMailbox) => Promise<void>][] = [
    ['saves a new email as it was written, and sends nothing', async (box) => {
      await save(box, email());
      same((await box.drafts()).map(values), [values(email())], 'drafts');
      same((await box.sent()).length, 0, 'sent emails');
    }],
    ['saves an answer in its email thread', async (box) => {
      await save(box, email({ threadRef: 'thread:1' }));
      same((await box.drafts()).map(values), [values(email({ threadRef: 'thread:1' }))], 'drafts');
      same((await box.sent()).length, 0, 'sent emails');
    }],
    ['gives each draft its own link', async (box) => {
      const [first, second] = [await save(box, email()), await save(box, email({ to: 'grace@example.com' }))];
      same(first === second, false, 'the same link twice');
    }],
  ];
  return tests.map(([name, run]) => ({ name: `messenger drafts: ${name}`, run: async () => run(await createMailbox()) }));
}
