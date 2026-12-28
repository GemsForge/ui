/** `@gemsforge/messenger/testing`: in-memory adapters, and the tests every site runs against its own. */
import { STARTED, conversationKey, contactKey, isWebLink } from './rules.js';
import type { ContactRef, FileInfo, LabelChange, LabelStore, Mailbox, MailboxEmail, MailLabel, MessengerStore, NewMessage, NewReply, NewTemplate, OutgoingEmail, OutgoingFile, ReceivedFile, OutgoingMail, SentEmail, StoredEvent, StoredMessage, StoredReply, StoredTemplate, TemplateStore } from './types.js';

/** A store that keeps everything in memory, for tests and demos. Rows are copied, so callers can't change them by accident. */
export function createMemoryStore(): MessengerStore {
  let messages: StoredMessage[] = [];
  let replies: StoredReply[] = [];
  let events: StoredEvent[] = [];
  let labels: MailLabel[] = [];
  let cursor: string | null = null;
  let newEmails: string[] = [];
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
      const row: StoredMessage = { ...message, id: id(), nextAction: '', deletedAt: null, sourceRef, labels: [] };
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
    labels: {
      async listLabels() { return labels.map((label) => ({ ...label })); },
      async saveLabels(saved) { labels = [...labels.filter((label) => !saved.some(({ id }) => id === label.id)), ...saved.map(({ id, name }) => ({ id, name }))]; },
      async deleteLabels(ids) {
        labels = labels.filter((label) => !ids.includes(label.id));
        messages = messages.map((row) => ({ ...row, labels: (row.labels ?? []).filter((label) => !ids.includes(label)) }));
      },
      async findBySource(sourceRefs) { return messages.filter((row) => row.sourceRef && sourceRefs.includes(row.sourceRef)).map((row) => ({ ...row })); },
      async changeLabels(ids, { add, remove }) {
        messages = messages.map((row) => (ids.includes(row.id) ? { ...row, labels: [...new Set([...(row.labels ?? []), ...add])].filter((label) => !remove.includes(label)) } : row));
      },
      async readCursor() { return cursor; },
      async saveCursor(next, since) {
        if (cursor !== since) return false;
        cursor = next;
        return true;
      },
    },
    newEmails: {
      async claim(at, since, limit) {
        newEmails = newEmails.filter((one) => one > since);
        if (newEmails.length >= limit) return false;
        newEmails.push(at);
        return true;
      },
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
    sendsFiles: true,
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

/** What the owner does in the mailbox itself, for tests. */
export interface MailboxOwner {
  /** Someone's email arrives in the inbox, with these files. Resolves to its `sourceRef`. */
  receive(email?: Partial<Omit<MailboxEmail, 'sourceRef' | 'files'>>, files?: { name: string; bytes: Uint8Array }[]): Promise<string>;
  addLabel(name: string): Promise<MailLabel>;
  renameLabel(id: string, name: string): Promise<void>;
  deleteLabel(id: string): Promise<void>;
  changeLabels(sourceRef: string, change: Partial<LabelChange>): Promise<void>;
  labelsOf(sourceRef: string): Promise<string[]>;
  /** Archives an email, moves it to the mailbox's own spam or trash, or back. */
  move(sourceRef: string, place: MailboxEmail['place']): Promise<void>;
  /** Moves an email to another tab. */
  setCategory(sourceRef: string, category: MailboxEmail['category']): Promise<void>;
  /** The owner sends an email from the mailbox. Resolves to its `sourceRef`. */
  send(email?: Partial<Omit<SentEmail, 'sourceRef'>>): Promise<string>;
  /** The owner writes a draft there and doesn't send it. */
  draft(email?: Partial<Omit<SentEmail, 'sourceRef'>>): Promise<void>;
  /** The email is deleted for good. */
  deleteEmail(sourceRef: string): Promise<void>;
  /** While true, the mailbox doesn't answer. */
  goDown(down: boolean): Promise<void>;
  /** The mailbox forgets what changed so far, as Gmail does after about a week. */
  forgetChanges(): Promise<void>;
}
/** A mailbox kept in memory, for tests and demos. `pageSize` is how many emails `changes` gives at once. */
export function createMemoryMailbox({ pageSize = 50 } = {}): { mailbox: Mailbox & Required<Pick<Mailbox, 'readFile'>>; owner: MailboxOwner } {
  let labels: MailLabel[] = [];
  const emails = new Map<string, MailboxEmail>();
  const sent = new Map<string, SentEmail>();
  /** What is in the files of each email, by the file's id. */
  const contents = new Map<string, Map<string, Uint8Array>>();
  /** Each email that changed, in order. A cursor is a place in it. */
  let changed: string[] = [];
  let forgotten = 0;
  let next = 0;
  let down = false;
  const check = (): void => { if (down) throw new Error('The mailbox did not answer.'); };
  const relabel = (sourceRef: string, { add = [], remove = [] }: Partial<LabelChange>): void => {
    const email = emails.get(sourceRef);
    if (!email) return;
    if ([...add, ...remove].some((id) => !labels.some((label) => label.id === id))) throw new Error('The mailbox has no such label.');
    emails.set(sourceRef, { ...email, labels: [...new Set([...email.labels, ...add])].filter((id) => !remove.includes(id)) });
    changed.push(sourceRef);
  };
  const set = (sourceRef: string, change: Partial<MailboxEmail>): void => {
    emails.set(sourceRef, { ...emails.get(sourceRef)!, ...change });
    changed.push(sourceRef);
  };
  const addLabel = (name: string): MailLabel => {
    if (labels.some((label) => label.name.toLowerCase() === name.toLowerCase())) throw new Error('That label exists.');
    const label = { id: `label:${++next}`, name };
    labels.push(label);
    return { ...label };
  };
  return {
    mailbox: {
      async readFile(sourceRef, fileId) {
        check();
        return (emails.has(sourceRef) && contents.get(sourceRef)?.get(fileId)?.slice()) || null;
      },
      async listLabels() { check(); return labels.map((label) => ({ ...label })); },
      async createLabel(name) { check(); return addLabel(name); },
      async changeLabels(sourceRefs, change) {
        check();
        for (const sourceRef of sourceRefs) relabel(sourceRef, change);
      },
      async readLabels(sourceRefs) {
        check();
        return sourceRefs.flatMap((sourceRef) => (emails.has(sourceRef) ? [{ sourceRef, labels: [...emails.get(sourceRef)!.labels] }] : []));
      },
      async answers(threadRefs) {
        check();
        return [...sent.values()].filter(({ threadRef }) => threadRef && threadRefs.includes(threadRef)).map((email) => ({ ...email }));
      },
      async changes(since) {
        check();
        const restarted = since !== null && Number(since) < forgotten;
        const from = since === null || restarted ? forgotten : Number(since);
        // From the beginning it goes by time, not by when each one changed.
        const time = (sourceRef: string): string => (emails.get(sourceRef) ?? sent.get(sourceRef))?.at ?? '';
        if (from === forgotten) changed = [...changed.slice(0, from), ...changed.slice(from).sort((a, b) => time(a).localeCompare(time(b)))];
        const to = Math.min(from + pageSize, changed.length);
        const found = [...new Set(changed.slice(from, to))].flatMap((sourceRef) => emails.get(sourceRef) ?? []);
        const left = [...new Set(changed.slice(from, to))].flatMap((sourceRef) => sent.get(sourceRef) ?? []);
        return { emails: found.map((email) => ({ ...email, labels: [...email.labels] })), sent: left.map((email) => ({ ...email })), cursor: String(to), more: to < changed.length, restarted };
      },
    },
    owner: {
      async receive(email = {}, files = []) {
        const id = ++next;
        const sourceRef = `mail:${id}`;
        contents.set(sourceRef, new Map(files.map(({ bytes }, i) => [String(i + 1), bytes.slice()])));
        emails.set(sourceRef, { threadRef: `thread:${id}`, at: '2026-01-05T09:00:00.000Z', name: 'Ada Example', email: 'ada@example.com', topic: 'Question', text: 'Hello, is this right?', channel: 'email', labels: [], place: 'inbox', category: null, ...email, files: files.map(({ name, bytes }, i) => ({ id: String(i + 1), name, size: bytes.length })), sourceRef });
        changed.push(sourceRef);
        return sourceRef;
      },
      async addLabel(name) { return addLabel(name); },
      async renameLabel(id, name) { labels = labels.map((label) => (label.id === id ? { id, name } : label)); },
      async deleteLabel(id) {
        labels = labels.filter((label) => label.id !== id);
        for (const [sourceRef, email] of emails) if (email.labels.includes(id)) emails.set(sourceRef, { ...email, labels: email.labels.filter((label) => label !== id) });
      },
      async changeLabels(sourceRef, change) { relabel(sourceRef, change); },
      async labelsOf(sourceRef) { return [...(emails.get(sourceRef)?.labels ?? [])]; },
      async move(sourceRef, place) { set(sourceRef, { place }); },
      async setCategory(sourceRef, category) { set(sourceRef, { category: category ?? null }); },
      async send(email = {}) {
        const sourceRef = `mail:${++next}`;
        sent.set(sourceRef, { to: 'ada@example.com', subject: 'Re: Question', text: 'Yes, it is.', at: '2026-01-06T09:00:00.000Z', threadRef: `thread:${next}`, ...email, sourceRef });
        changed.push(sourceRef);
        return sourceRef;
      },
      async draft() { /* Drafts are never reported. */ },
      async deleteEmail(sourceRef) { emails.delete(sourceRef); },
      async goDown(value) { down = value; },
      async forgetChanges() {
        // Everything still there is reported again from the start.
        const start = changed.length + 1;
        changed = [...Array<string>(start).fill(''), ...emails.keys(), ...sent.keys()];
        forgotten = start;
      },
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
  /** `labels` in the store. Needed when the site has a `mailbox`. */
  labels: boolean;
  /** `newEmails` in the store. Needed when the site turns that feature on. */
  newEmails: boolean;
  /** `files` on messages and replies. Needed when the site turns `attachments` on. */
  files: boolean;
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
  const can: StoreSupport = { phoneContacts: true, sourceRefs: true, threadRefs: true, nextActions: true, trash: true, spam: true, drafts: true, labels: true, newEmails: true, files: true, ...support };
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
  if (can.files) {
    const files: ReceivedFile[] = [{ id: 'part:1', name: 'Zoë’s “plan” & more.pdf', size: 1_234_567 }, { id: 'part:2', name: 'photo.jpg', size: 0 }];
    const details = (rows: FileInfo[] | undefined): unknown[] => (rows ?? []).map(({ name, size }) => [name, size]);
    add('keeps the details of the files that came with a message, and where they are', async (store) => {
      const row = await insert(store, { sourceRef: 'mail:1', files });
      const other = await insert(store, { at: TIMES[1] });
      const [listed, kept] = [await all(store), await store.findMessages({ by: 'email', value: 'ada@example.com' }, { trashed: false })];
      for (const rows of [[row], listed, kept]) same(rows.find(({ id }) => id === row.id)?.files?.map(({ id, name, size }) => [id, name, size]), files.map(({ id, name, size }) => [id, name, size]), 'files');
      same(kept.find(({ id }) => id === row.id)?.sourceRef, 'mail:1', 'sourceRef');
      same(kept.find(({ id }) => id === other.id)?.files ?? [], [], 'files of a message without any');
    });
    add('keeps the details of the files that went with a reply', async (store) => {
      const row = await insert(store);
      const sent = { messageId: row.id, at: TIMES[1], kind: 'reply', to: 'ada@example.com', subject: 'Re: Question', text: 'Yes.', sourceRef: null, threadRef: null } as const;
      const saved = await store.insertReply({ ...sent, files: files.map(({ name, size }) => ({ name, size })) });
      await store.insertReply({ ...sent, at: TIMES[2] });
      const rows = await store.listReplies([row.id]);
      same([details(saved?.files), ...rows.sort((a, b) => (a.at < b.at ? -1 : 1)).map((reply) => details(reply.files))], [details(files), details(files), []], 'files');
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
  if (can.labels) addLabelTests(add, insert, can);
  if (can.newEmails) addNewEmailTests(add, insert);
  return tests;
}

function addNewEmailTests(
  add: (name: string, body: (store: MessengerStore) => Promise<void>) => void,
  insert: (store: MessengerStore, over?: Partial<NewMessage>) => Promise<StoredMessage>,
): void {
  const claim = (store: MessengerStore, ...of: [at: string, since: string, limit: number]): Promise<boolean> => {
    if (!store.newEmails) throw new Error('This store has no `newEmails`. Leave the tests out with `{ newEmails: false }` when the site keeps that feature off.');
    return store.newEmails.claim(...of);
  };
  add('keeps the channel of a conversation the owner started', async (store) => {
    const row = await insert(store, { channel: STARTED, status: 'replied' });
    const [listed] = await store.listMessages({ trashed: false, limit: 5 });
    const [found] = await store.findMessages({ by: 'email', value: 'ada@example.com' }, { trashed: false });
    same([row.channel, listed?.channel, found?.channel], [STARTED, STARTED, STARTED], 'channel');
  });
  add('counts new emails up to the limit, and forgets old ones', async (store) => {
    // Two at the same moment are two.
    same([await claim(store, TIMES[1], TIMES[0], 2), await claim(store, TIMES[1], TIMES[0], 2), await claim(store, TIMES[1], TIMES[0], 2)], [true, true, false], 'up to the limit');
    same(await claim(store, TIMES[2], TIMES[1], 2), true, 'once the others are too old');
    same(await claim(store, TIMES[2], TIMES[1], 0), false, 'with a limit of 0');
  });
  add('never counts past the limit when many new emails come at once', async (store) => {
    const counted = await Promise.all(Array.from({ length: 12 }, () => claim(store, TIMES[1], TIMES[0], 5)));
    same(counted.filter(Boolean).length, 5, 'counted');
  });
}

function addLabelTests(
  add: (name: string, body: (store: MessengerStore) => Promise<void>) => void,
  insert: (store: MessengerStore, over?: Partial<NewMessage>) => Promise<StoredMessage>,
  can: StoreSupport,
): void {
  const [invoices, family] = [{ id: 'label:1', name: 'Invoices' }, { id: 'label:2', name: 'Family' }];
  const labelsOf = (store: MessengerStore): LabelStore => {
    if (!store.labels) throw new Error('This store has no `labels`. Leave the tests out with `{ labels: false }` when the site has no mailbox.');
    return store.labels;
  };
  const names = async (store: MessengerStore) => (await labelsOf(store).listLabels()).map(({ id, name }) => [id, name]).sort();
  const on = (row: StoredMessage | undefined) => [...(row?.labels ?? ['no such message'])].sort();
  const read = async (store: MessengerStore, id: string, trashed = false) => on((await store.listMessages({ trashed, limit: 50 })).find((row) => row.id === id));
  add('keeps labels, and their new names', async (store) => {
    same(await names(store), [], 'labels at the start');
    await labelsOf(store).saveLabels([invoices, family]);
    await labelsOf(store).saveLabels([{ ...invoices, name: 'Bills' }]);
    same(await names(store), [['label:1', 'Bills'], ['label:2', 'Family']], 'labels');
  });
  add('changes the labels of the messages it is given, and nothing else', async (store) => {
    await labelsOf(store).saveLabels([invoices, family]);
    const [first, second, other] = [await insert(store), await insert(store, { at: TIMES[1] }), await insert(store, { email: 'grace@example.com' })];
    same(await read(store, first.id), [], 'labels of a new message');
    await labelsOf(store).changeLabels([first.id, second.id, other.id], { add: [invoices.id], remove: [] });
    // Adding what is there already, and taking off what isn't, is not an error.
    await labelsOf(store).changeLabels([first.id], { add: [family.id, invoices.id], remove: [] });
    await labelsOf(store).changeLabels([second.id], { add: [], remove: [invoices.id, family.id] });
    same([await read(store, first.id), await read(store, second.id), await read(store, other.id)], [['label:1', 'label:2'], [], ['label:1']], 'labels');
    const found = await store.findMessages({ by: 'email', value: 'ada@example.com' }, { trashed: false });
    same(on(found.find((row) => row.id === first.id)), ['label:1', 'label:2'], 'labels from findMessages');
  });
  add('labels more than 100 messages at once', async (store) => {
    await labelsOf(store).saveLabels([invoices]);
    const rows: StoredMessage[] = [];
    for (let i = 0; i < 120; i++) rows.push(await insert(store));
    await labelsOf(store).changeLabels(rows.map((row) => row.id), { add: [invoices.id], remove: [] });
    same((await store.listMessages({ trashed: false, limit: 200 })).filter((row) => row.labels?.includes(invoices.id)).length, 120, 'labeled messages');
  });
  add('handles more than 100 labels at once', async (store) => {
    const many = Array.from({ length: 120 }, (_, i) => ({ id: `label:many-${i}`, name: `Label ${i}` }));
    const row = await insert(store);
    await labelsOf(store).saveLabels(many);
    same((await names(store)).length, 120, 'labels');
    const every = many.map(({ id }) => id);
    await labelsOf(store).changeLabels([row.id], { add: every, remove: [] });
    same((await read(store, row.id)).length, 120, 'labels on the message');
    await labelsOf(store).changeLabels([row.id], { add: [], remove: every.slice(1) });
    same(await read(store, row.id), [every[0]], 'labels left on the message');
    await labelsOf(store).deleteLabels(every);
    same([await names(store), await read(store, row.id)], [[], []], 'after deleting them');
  });
  add('takes a deleted label off every message', async (store) => {
    await labelsOf(store).saveLabels([invoices, family]);
    const [row, trashed] = [await insert(store), await insert(store)];
    await labelsOf(store).changeLabels([row.id, trashed.id], { add: [invoices.id, family.id], remove: [] });
    if (can.trash) await store.setDeleted([trashed.id], TIMES[2]);
    await labelsOf(store).deleteLabels([invoices.id]);
    same([await names(store), await read(store, row.id), await read(store, trashed.id, can.trash)], [[['label:2', 'Family']], ['label:2'], ['label:2']], 'what is left');
  });
  add('remembers where the last sync stopped', async (store) => {
    same(await labelsOf(store).readCursor(), null, 'before the first sync');
    same(await labelsOf(store).saveCursor('100', null), true, 'the first save');
    same(await labelsOf(store).saveCursor('101', '100'), true, 'the next save');
    same(await labelsOf(store).saveCursor('102', '100'), false, 'a save from a sync that fell behind');
    same(await labelsOf(store).saveCursor('102', null), false, 'a save from a first sync that fell behind');
    same(await labelsOf(store).readCursor(), '101', 'cursor');
  });
  if (!can.sourceRefs) return;
  add('finds messages by where they came from', async (store) => {
    const [first, second] = [await insert(store, { sourceRef: 'mail:1' }), await insert(store, { sourceRef: 'mail:2' })];
    await insert(store, { sourceRef: 'mail:3' });
    if (can.trash) await store.setDeleted([second.id], TIMES[2]);
    // More than a database takes in one question.
    const refs = [...Array.from({ length: 120 }, (_, i) => `mail:none-${i}`), 'mail:1', 'mail:2'];
    same((await labelsOf(store).findBySource(refs)).map((row) => [row.id, row.sourceRef]).sort(), [[first.id, 'mail:1'], [second.id, 'mail:2']].sort(), 'messages');
    same((await store.listMessages({ trashed: false, limit: 50 })).find((row) => row.id === first.id)?.sourceRef, 'mail:1', 'sourceRef in the list');
  });
}

/** A site's mailbox over a stand-in for its email service, and what the owner does there. */
export interface TestInbox {
  mailbox: Mailbox;
  owner: MailboxOwner;
}
/**
 * Tests for a site's `mailbox`, run the same way as `storeTests`. `createInbox` must return an empty mailbox each time.
 * Use a stand-in for the email service, never the owner's real mailbox. Turn `files` off for one without `readFile`.
 */
export function mailboxTests(createInbox: () => TestInbox | Promise<TestInbox>, { files = true }: { files?: boolean } = {}): StoreTest[] {
  /** Everything there is to read after `since`. */
  const readAll = async (mailbox: Mailbox, since: string | null) => {
    const emails = new Map<string, MailboxEmail>();
    const sent: SentEmail[] = [];
    let [cursor, restarted] = [since, false];
    for (let i = 0; i < 1000; i++) {
      const page = await mailbox.changes(cursor);
      for (const email of page.emails) emails.set(email.sourceRef, email);
      sent.push(...page.sent);
      restarted ||= page.restarted === true;
      if (page.more && page.cursor === cursor) throw new Error('changes says there is more, but its cursor didn’t move');
      cursor = page.cursor;
      if (!page.more) return { emails, sent, cursor, restarted };
    }
    throw new Error('changes never came to an end');
  };
  const held = async ({ mailbox }: TestInbox, ref: string) => (await mailbox.readLabels([ref])).map(({ labels }) => [...labels].sort());
  const rejects = async (work: () => Promise<unknown>, what: string): Promise<void> => {
    const failed = await work().then(() => false, () => true);
    same(failed, true, `${what} throws`);
  };
  const tests: [string, (box: TestInbox) => Promise<void>][] = [
    ['reports each email once, as it is in the mailbox', async ({ mailbox, owner }) => {
      const label = await owner.addLabel('Invoices');
      const ref = await owner.receive({ name: 'Ada Example', email: 'ada@example.com', topic: 'March', text: 'See below.', at: TIMES[1], labels: [label.id] });
      const other = await owner.receive({ category: 'promotions' });
      const archived = await owner.receive({ place: 'archive' });
      const { emails, cursor } = await readAll(mailbox, null);
      const { name, email, topic, text, at, labels, place, threadRef } = emails.get(ref)!;
      same({ name, email, topic, text: text.trim(), at, labels, place }, { name: 'Ada Example', email: 'ada@example.com', topic: 'March', text: 'See below.', at: TIMES[1], labels: [label.id], place: 'inbox' }, 'email');
      same([typeof threadRef, threadRef === ''], ['string', false], 'threadRef');
      same([emails.get(ref)!.category ?? null, emails.get(other)?.category], [null, 'promotions'], 'categories');
      same(emails.get(archived)?.place ?? 'archive', 'archive', 'an archived email in the inbox');
      same((await readAll(mailbox, cursor)).emails.size, 0, 'emails the second time');
    }],
    ['reports a change the owner makes in the mailbox', async ({ mailbox, owner }) => {
      const [label, ref] = [await owner.addLabel('Invoices'), await owner.receive()];
      await owner.receive({ email: 'grace@example.com' });
      const { cursor } = await readAll(mailbox, null);
      await owner.changeLabels(ref, { add: [label.id] });
      const added = await readAll(mailbox, cursor);
      same([...added.emails.values()].map((email) => [email.sourceRef, email.labels]), [[ref, [label.id]]], 'after adding');
      await owner.changeLabels(ref, { remove: [label.id] });
      same([...(await readAll(mailbox, added.cursor)).emails.values()].map((email) => [email.sourceRef, email.labels]), [[ref, []]], 'after removing');
    }],
    ['reports an email that is archived, deleted, brought back or moved to another tab', async ({ mailbox, owner }) => {
      const ref = await owner.receive({ category: 'promotions' });
      let { cursor } = await readAll(mailbox, null);
      const after = async () => {
        const next = await readAll(mailbox, cursor);
        cursor = next.cursor;
        return next.emails.get(ref);
      };
      await owner.setCategory(ref, null);
      same((await after())?.category ?? null, null, 'category');
      for (const place of ['archive', 'inbox', 'gone', 'inbox'] as const) {
        await owner.move(ref, place);
        same((await after())?.place, place, 'place');
      }
    }],
    ['starts with the oldest email, received or sent', async ({ mailbox, owner }) => {
      await owner.send({ at: TIMES[2] });
      await owner.receive({ at: TIMES[1] });
      await owner.receive({ at: TIMES[0] });
      let [cursor, latest] = [null as string | null, ''];
      for (let page = 0; page < 1000; page++) {
        const next = await mailbox.changes(cursor);
        const times = [...next.emails, ...next.sent].map(({ at }) => at).sort();
        same(times.length > 0 && times[0]! < latest, false, 'an older email on a later page');
        latest = times.at(-1) ?? latest;
        cursor = next.cursor;
        if (!next.more) break;
      }
      same(latest, TIMES[2], 'time of the last one');
    }],
    ['finds what the owner answered in a thread, and never a draft', async ({ mailbox, owner }) => {
      const ref = await owner.receive({ threadRef: 'thread:asked' });
      const other = await owner.receive({ threadRef: 'thread:other' });
      const threads = new Map([...(await readAll(mailbox, null)).emails].map(([sourceRef, { threadRef }]) => [sourceRef, threadRef]));
      const threadRef = threads.get(ref)!;
      same(await mailbox.answers([threadRef]), [], 'answers before there is one');
      await owner.draft({ threadRef });
      const answer = await owner.send({ threadRef, to: 'ada@example.com', at: TIMES[2] });
      same((await mailbox.answers([threadRef, threads.get(other)!])).map(({ sourceRef, to, at }) => [sourceRef, to, at]), [[answer, 'ada@example.com', TIMES[2]]], 'answers');
      same((await mailbox.answers([threads.get(other)!])).length, 0, 'answers in another thread');
      await owner.deleteEmail(other);
      same((await mailbox.answers([threads.get(other)!, threadRef])).length, 1, 'answers when a thread is gone');
    }],
    ['finds answers in more than 100 threads', async ({ mailbox, owner }) => {
      const refs: string[] = [];
      for (let i = 0; i < 120; i++) refs.push(await owner.receive({ threadRef: `thread:many-${i}` }));
      const { emails } = await readAll(mailbox, null);
      const threads = refs.map((ref) => emails.get(ref)!.threadRef!);
      const answer = await owner.send({ threadRef: threads[119]! });
      same((await mailbox.answers(threads)).map(({ sourceRef }) => sourceRef), [answer], 'answers');
    }],
    ['reports email the owner sent, once, and never a draft', async ({ mailbox, owner }) => {
      await owner.draft({ text: 'Not yet' });
      const ref = await owner.send({ to: 'ada@example.com', subject: 'Re: March', text: 'Here it is.', at: TIMES[1] });
      const { sent, cursor } = await readAll(mailbox, null);
      same(sent.map(({ sourceRef, to, subject, text, at }) => [sourceRef, to, subject, text.trim(), at]), [[ref, 'ada@example.com', 'Re: March', 'Here it is.', TIMES[1]]], 'sent email');
      await owner.draft();
      same((await readAll(mailbox, cursor)).sent.length, 0, 'sent email the second time');
    }],
    ['changes labels in the mailbox, and reports that too', async (box) => {
      const { mailbox, owner } = box;
      const [invoices, family] = [await owner.addLabel('Invoices'), await owner.addLabel('Family')];
      const [ref, other] = [await owner.receive({ labels: [family.id] }), await owner.receive()];
      const { cursor } = await readAll(mailbox, null);
      await mailbox.changeLabels([ref], { add: [invoices.id], remove: [family.id] });
      same([await owner.labelsOf(ref), await owner.labelsOf(other)], [[invoices.id], []], 'labels in the mailbox');
      same([await held(box, ref), (await readAll(mailbox, cursor)).emails.get(ref)?.labels], [[[invoices.id]], [invoices.id]], 'labels it reports');
    }],
    ['keeps a label the owner put on meanwhile', async (box) => {
      const { mailbox, owner } = box;
      const [invoices, family, ref] = [await owner.addLabel('Invoices'), await owner.addLabel('Family'), await owner.receive()];
      await owner.changeLabels(ref, { add: [family.id] });
      await mailbox.changeLabels([ref], { add: [invoices.id], remove: [] });
      same(await held(box, ref), [[invoices.id, family.id].sort()], 'labels');
      // The same change twice is not an error: a retry sends it again.
      await mailbox.changeLabels([ref], { add: [invoices.id], remove: [] });
      same(await held(box, ref), [[invoices.id, family.id].sort()], 'labels after a retry');
    }],
    ['makes a label, and follows a new name and a deleted one', async (box) => {
      const { mailbox, owner } = box;
      const made = await mailbox.createLabel('Invoices');
      const ref = await owner.receive({ labels: [made.id] });
      same((await mailbox.listLabels()).map(({ id, name }) => [id, name]), [[made.id, 'Invoices']], 'labels');
      await owner.renameLabel(made.id, 'Bills');
      same([(await mailbox.listLabels()).map(({ id, name }) => [id, name]), await held(box, ref)], [[[made.id, 'Bills']], [[made.id]]], 'after a new name');
      await owner.deleteLabel(made.id);
      same([await mailbox.listLabels(), await held(box, ref)], [[], [[]]], 'after deleting it');
    }],
    ['skips an email that is no longer there, and changes the rest', async (box) => {
      const { mailbox, owner } = box;
      const [label, gone, kept] = [await owner.addLabel('Invoices'), await owner.receive(), await owner.receive()];
      await owner.deleteEmail(gone);
      await mailbox.changeLabels([gone, kept], { add: [label.id], remove: [] });
      same(await mailbox.readLabels([gone, kept]), [{ sourceRef: kept, labels: [label.id] }], 'labels');
    }],
    ['handles more than 100 emails at once', async ({ mailbox, owner }) => {
      const label = await owner.addLabel('Invoices');
      const refs: string[] = [];
      for (let i = 0; i < 120; i++) refs.push(await owner.receive());
      same((await readAll(mailbox, null)).emails.size, 120, 'emails');
      await mailbox.changeLabels(refs, { add: [label.id], remove: [] });
      same((await mailbox.readLabels(refs)).filter(({ labels }) => labels.includes(label.id)).length, 120, 'labeled emails');
    }],
    ['throws when the mailbox does not answer, and works again after', async (box) => {
      const { mailbox, owner } = box;
      const [label, ref] = [await owner.addLabel('Invoices'), await owner.receive()];
      const { cursor, emails } = await readAll(mailbox, null);
      const threadRef = emails.get(ref)!.threadRef!;
      await owner.goDown(true);
      await rejects(() => mailbox.changeLabels([ref], { add: [label.id], remove: [] }), 'changeLabels');
      await rejects(() => mailbox.createLabel('Family'), 'createLabel');
      await rejects(() => mailbox.listLabels(), 'listLabels');
      await rejects(() => mailbox.readLabels([ref]), 'readLabels');
      await rejects(() => mailbox.answers([threadRef]), 'answers');
      await rejects(() => mailbox.changes(cursor), 'changes');
      await owner.goDown(false);
      same(await owner.labelsOf(ref), [], 'labels after a failed change');
      await mailbox.changeLabels([ref], { add: [label.id], remove: [] });
      same((await readAll(mailbox, cursor)).emails.get(ref)?.labels, [label.id], 'labels after a retry');
    }],
    ['refuses a label that is gone', async ({ mailbox, owner }) => {
      const [label, ref] = [await owner.addLabel('Invoices'), await owner.receive()];
      await owner.deleteLabel(label.id);
      await rejects(() => mailbox.changeLabels([ref], { add: [label.id], remove: [] }), 'changeLabels');
    }],
    ['starts again, and says so, when it forgot what changed', async ({ mailbox, owner }) => {
      const [label, ref] = [await owner.addLabel('Invoices'), await owner.receive()];
      const { cursor } = await readAll(mailbox, null);
      await owner.changeLabels(ref, { add: [label.id] });
      await owner.forgetChanges();
      const { emails, restarted } = await readAll(mailbox, cursor);
      same([restarted, emails.get(ref)?.labels], [true, [label.id]], 'what it reports');
    }],
  ];
  if (files) {
    tests.push(['says which files came with an email, and reads one only when it is asked for', async ({ mailbox, owner }) => {
      const [plan, photo] = [Uint8Array.from([37, 80, 68, 70, 0, 255, 13, 10, 200]), Uint8Array.from({ length: 70_000 }, (_, i) => i % 251)];
      const ref = await owner.receive({}, [{ name: 'Zoë’s plan.pdf', bytes: plan }, { name: 'photo.jpg', bytes: photo }]);
      const other = await owner.receive({}, [{ name: 'other.pdf', bytes: plan.slice(0, 4) }]);
      const listed = (await readAll(mailbox, null)).emails.get(ref)?.files ?? [];
      same(listed.map(({ name, size }) => [name, size]), [['Zoë’s plan.pdf', plan.length], ['photo.jpg', photo.length]], 'files');
      const read = async (sourceRef: string, id: string): Promise<number[] | null> => { const bytes = await mailbox.readFile!(sourceRef, id); return bytes && [...bytes]; };
      same(await read(ref, listed[1]!.id), [...photo], 'the second file');
      // The email is looked up again, as after a new sync, and the first id still works.
      await readAll(mailbox, null);
      same(await read(ref, listed[0]!.id), [...plan], 'the first file');
      same(await read(ref, 'no-such-file'), null, 'a file that never was');
      await owner.deleteEmail(ref);
      same(await read(ref, listed[0]!.id), null, 'a file of an email that is gone');
      await owner.goDown(true);
      await rejects(() => mailbox.readFile!(other, '1'), 'readFile while the mailbox is down');
    }]);
  }
  return tests.map(([name, run]) => ({ name: `messenger mailbox: ${name}`, run: async () => run(await createInbox()) }));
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

/**
 * Tests for a site's `sendsFiles`, run the same way as `draftTests`, with the same stand-in: what it got must hold each file's name,
 * type and bytes. They check `saveDraft` too when there is one.
 */
export function fileTests(createMailbox: () => TestMailbox | Promise<TestMailbox>): StoreTest[] {
  const file = (name: string, type: string, bytes: number[]): OutgoingFile => ({ name, type, bytes: Uint8Array.from(bytes) });
  const files = [file('Zoë’s plan.pdf', 'application/pdf', [37, 80, 68, 70, 0, 255, 13, 10, 200]), file('photo.jpg', 'image/jpeg', Array.from({ length: 70_000 }, (_, i) => i % 251))];
  const email: OutgoingEmail = { to: 'ada@example.com', subject: 'Re: Question', text: 'Here they are.', html: '<p>Here they are.</p>', threadRef: 'thread:1' };
  const values = (rows: OutgoingEmail[]): unknown[] => rows.map((row) => (row.files ?? []).map(({ name, type, bytes }) => [name, type, [...bytes]]));
  const tests: [string, (box: TestMailbox) => Promise<void>][] = [
    ['sends each file as it is', async ({ mail, sent }) => {
      same(mail.sendsFiles, true, 'sendsFiles');
      await mail.send({ ...email, files });
      await mail.send(email);
      same(values(await sent()), values([{ ...email, files }, email]), 'files of the sent emails');
    }],
    ['saves each file with a draft', async ({ mail, drafts }) => {
      if (!mail.saveDraft) return;
      await mail.saveDraft({ ...email, files });
      same(values(await drafts()), values([{ ...email, files }]), 'files of the drafts');
    }],
  ];
  return tests.map(([name, run]) => ({ name: `messenger files: ${name}`, run: async () => run(await createMailbox()) }));
}
