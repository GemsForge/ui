/** `@gemsforge/messenger/server`: the messenger a site runs in its Worker. */
import {
  LIMITS, OPEN_STATUSES, SORTS, arrivalStatus, buildTimeline, cleanLine, cleanText, compareConversations, contactKey, contactOf, conversationKey, conversationStatus,
  groupMessages, isEmail, matchesSearch, normalizeEmail, oldestFirst, parseKey, phoneDigits, replyThread, statusChange, summarize, textToHtml, type Sort, type SortPoint,
} from './rules.js';
import {
  STATUSES,
  type ContactRef, type Conversation, type ConversationDetail, type ConversationList, type Features, type IncomingMessage, type MessengerConfig, type NewReply, type SentEmail,
  type Settings, type Status, type StoredMessage,
} from './types.js';

export interface Messenger {
  /** Answers a request under `basePath`; null for any other path, so the site can carry on routing. */
  handle(request: Request): Promise<Response | null>;
  /** Stores a message from a form or mailbox. Returns null when its `sourceRef` is already stored. */
  receive(message: IncomingMessage): Promise<StoredMessage | null>;
  /** Stores an email the owner sent elsewhere. False when it is already stored or the person has no conversation. */
  recordSentEmail(email: SentEmail): Promise<boolean>;
  /** Reads the site's mailbox. Call it from a scheduled job. */
  sync(): Promise<{ received: number; sent: number }>;
  /** Deletes messages that have been in the trash for `trashDays`. Call it from a scheduled job. */
  purgeTrash(): Promise<number>;
}

const FEATURES_OFF: Features = { replies: false, notes: false, nextActions: false, trash: false, spam: false };
const DEFAULTS: Settings = { basePath: '/api/messenger', pageSize: 100, scanLimit: 2000, trashDays: 30, trustedOrigins: [] };
const MAX_BODY = 200_000;
const HEADERS = { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow', 'x-content-type-options': 'nosniff' };

/** An answer the person can act on. Anything else thrown becomes a plain "Something went wrong". */
class Refusal extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}
const notFound = (): Refusal => new Refusal(404, 'That conversation no longer exists.');
const reply = (body: unknown, status = 200): Response => Response.json(body, { status, headers: HEADERS });

const isStatus = (value: unknown): value is Status => (STATUSES as readonly unknown[]).includes(value);
const ids = (messages: readonly StoredMessage[]): string[] => messages.map((message) => message.id);
const latestOf = (messages: readonly StoredMessage[]): StoredMessage => messages[messages.length - 1]!;

async function readBody(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (text.length > MAX_BODY) throw new Refusal(413, 'That is too long.');
  let body: unknown = null;
  try { body = JSON.parse(text); } catch { /* refused below */ }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new Refusal(400, 'Send the change as JSON.');
  return body as Record<string, unknown>;
}

/** A text field from a request: cleaned, and refused rather than cut when it is too long. */
function field(body: Record<string, unknown>, name: string, limit: number, label: string): string {
  const value = body[name] ?? '';
  if (typeof value !== 'string') throw new Refusal(422, `${label} must be text.`);
  const text = cleanText(value);
  if (text.length > limit) throw new Refusal(422, `${label} can be up to ${limit} characters.`);
  return text;
}

function isoParam(params: URLSearchParams, name: string): string | null {
  const value = params.get(name);
  if (!value) return null;
  const time = Date.parse(value);
  if (Number.isNaN(time)) throw new Refusal(422, `${name} must be a date.`);
  return new Date(time).toISOString();
}

function parseCursor(value: string | null): SortPoint | null {
  if (!value) return null;
  try {
    const [key, name, lastAt, waitingSince] = JSON.parse(value) as unknown[];
    if (typeof key === 'string' && typeof name === 'string' && typeof lastAt === 'string' && (waitingSince === null || typeof waitingSince === 'string')) {
      return { key, name, lastAt, waitingSince };
    }
  } catch { /* refused below */ }
  throw new Refusal(422, 'That page link is not valid. Load the list again.');
}
const writeCursor = (row: Conversation): string => JSON.stringify([row.key, row.name, row.lastAt, row.waitingSince]);

export function createMessenger(config: MessengerConfig): Messenger {
  const { store, signIn, outgoing, incoming } = config;
  const features: Features = { ...FEATURES_OFF, ...config.features };
  const settings: Settings = { ...DEFAULTS, ...config.settings };
  const basePath = settings.basePath.replace(/\/+$/, '');
  const onError = config.onError ?? ((error: unknown) => console.error('messenger', error));
  if (features.replies && !outgoing) throw new Error('Messenger: replies are on, so set `outgoing` to send them.');
  /** A check that fails counts as not connected, so the inbox still opens. */
  async function emailConnected(): Promise<boolean> {
    try {
      return config.emailConnected ? (await config.emailConnected()) === true : true;
    } catch (error) {
      onError(error);
      return false;
    }
  }
  const now = (): string => new Date().toISOString();

  function requireFeature(name: keyof Features): void {
    if (features[name] !== true) throw new Refusal(403, 'This feature is not turned on for this site.');
  }

  /** One contact's messages, oldest first. The key is checked again here, so an adapter that matches loosely can't mix people. */
  async function messagesOf(contact: ContactRef, trashed: boolean): Promise<StoredMessage[]> {
    const key = contactKey(contact);
    return oldestFirst((await store.findMessages(contact, { trashed })).filter((row) => conversationKey(row) === key && (row.deletedAt !== null) === trashed));
  }
  async function existing(contact: ContactRef, trashed = false): Promise<StoredMessage[]> {
    const messages = await messagesOf(contact, trashed);
    if (!messages.length) throw notFound();
    return messages;
  }

  /** Moves messages to a status and writes one line of history. Returns the conversation's status afterwards. */
  async function moveTo(messages: StoredMessage[], from: readonly Status[], to: Status, why: string): Promise<Status> {
    const before = conversationStatus(messages.map((row) => row.status));
    const moving = messages.filter((row) => from.includes(row.status) && row.status !== to);
    if (!moving.length) return before;
    await store.setStatus(ids(moving), to);
    const after = conversationStatus(messages.map((row) => (moving.includes(row) ? to : row.status)));
    if (after !== before) await store.insertEvent({ messageId: latestOf(messages).id, at: now(), kind: 'status', text: statusChange(before, after, why) });
    return after;
  }

  /** Stores a sent email and, for a real reply, marks what it answers as Replied. */
  async function saveReply(messages: StoredMessage[], sent: Omit<NewReply, 'messageId'>, why: string): Promise<{ saved: boolean; status: Status }> {
    const status = conversationStatus(messages.map((row) => row.status));
    const answered = messages.filter((row) => row.at <= sent.at);
    const saved = await store.insertReply({ ...sent, messageId: (answered[answered.length - 1] ?? messages[0]!).id });
    if (!saved) return { saved: false, status };
    if (sent.kind !== 'reply' || !answered.length) return { saved: true, status };
    // A message that arrived after the email was sent is still owed an answer, so it keeps its status.
    const later = messages.filter((row) => row.at > sent.at);
    const after = await moveTo(answered, OPEN_STATUSES, 'replied', why);
    return { saved: true, status: later.length ? conversationStatus([after, ...later.map((row) => row.status)]) : after };
  }

  async function list(params: URLSearchParams): Promise<ConversationList> {
    const trashed = params.get('trash') === '1';
    if (trashed) requireFeature('trash');
    const status = params.get('status') || '';
    if (status && status !== 'all' && !isStatus(status)) throw new Refusal(422, 'Choose a valid status.');
    const sort = (params.get('sort') || 'recent') as Sort;
    if (!SORTS.includes(sort)) throw new Refusal(422, 'Choose a valid order.');
    const query = params.get('q') ?? '';
    if (query.length > LIMITS.search) throw new Refusal(422, `Search for up to ${LIMITS.search} characters.`);
    const topic = params.get('topic');
    const channel = params.get('channel');
    const since = isoParam(params, 'since');
    const until = isoParam(params, 'until');
    const cursor = parseCursor(params.get('cursor'));

    const read = (inTrash: boolean) => store.listMessages({ trashed: inTrash, limit: settings.scanLimit + 1 });
    const [active, trash, replies, connected] = await Promise.all([read(false), features.trash ? read(true) : [], store.latestReplies({ trashed }), emailConnected()]);
    const rows = trashed ? trash : active;
    const lastReply = new Map(replies.map((row) => [row.messageId, row.at]));
    const everyone = [...groupMessages(rows.slice(0, settings.scanLimit)).values()].map((messages) => {
      const at = messages.map((row) => lastReply.get(row.id) ?? '').sort().pop();
      return { messages, row: summarize(messages, at || null) };
    });

    const counts = { new: 0, 'needs-reply': 0, replied: 0, closed: 0, spam: 0, trash: groupMessages(trash.slice(0, settings.scanLimit)).size };
    for (const messages of groupMessages(active.slice(0, settings.scanLimit)).values()) counts[conversationStatus(oldestFirst(messages).map((row) => row.status))]++;

    const order = compareConversations(sort);
    const matches = everyone
      .filter(({ row }) => (isStatus(status) ? row.status === status : status === 'all' || trashed || row.status !== 'spam'))
      .filter(({ row }) => (!topic || row.topics.includes(topic)) && (!channel || row.channels.includes(channel)))
      .filter(({ row }) => (!since || row.lastAt >= since) && (!until || row.lastAt < until))
      .filter(({ messages }) => matchesSearch(messages, query))
      .map(({ row }) => row)
      .filter((row) => !cursor || order(row, cursor) > 0)
      .sort(order);
    const page = matches.slice(0, settings.pageSize);
    const values = (pick: (row: Conversation) => string[]) => [...new Set(everyone.flatMap(({ row }) => pick(row)))].sort();
    return {
      conversations: page,
      nextCursor: matches.length > page.length ? writeCursor(page[page.length - 1]!) : null,
      counts,
      topics: values((row) => row.topics),
      channels: values((row) => row.channels),
      truncated: rows.length > settings.scanLimit,
      emailConnected: connected,
      features,
    };
  }

  async function detail(contact: ContactRef, trashed: boolean): Promise<ConversationDetail> {
    if (trashed) requireFeature('trash');
    const messages = await existing(contact, trashed);
    const [replies, events, connected] = await Promise.all([store.listReplies(ids(messages)), store.listEvents(ids(messages)), emailConnected()]);
    const conversation = summarize(messages, oldestFirst(replies).pop()?.at ?? null);
    return {
      conversation,
      timeline: buildTimeline(messages, replies, events),
      replySubject: replyThread(messages, replies).subject,
      canReply: features.replies && connected && !trashed && isEmail(normalizeEmail(conversation.email)),
      emailConnected: connected,
      features,
    };
  }

  async function sendReply(contact: ContactRef, body: Record<string, unknown>): Promise<Response> {
    requireFeature('replies');
    const text = field(body, 'text', LIMITS.reply, 'A reply');
    const typed = cleanLine(field(body, 'subject', LIMITS.subject, 'A subject'), LIMITS.subject);
    const kind = body.kind ?? 'reply';
    if (kind !== 'reply' && kind !== 'ack') throw new Refusal(422, 'Choose reply or ack.');
    if (!text) throw new Refusal(422, 'Write your reply first.');
    const messages = await existing(contact);
    // Only ever to the address the conversation is with, never one from the request.
    const to = contact.by === 'email' ? contact.value : '';
    if (!isEmail(to)) throw new Refusal(422, 'This person didn’t leave an email address. Call or text them instead.');
    if (!(await emailConnected())) throw new Refusal(409, 'Email isn’t connected, so nothing was sent.');
    const thread = replyThread(messages, await store.listReplies(ids(messages)));
    const subject = typed || thread.subject;
    let sent;
    try {
      sent = await outgoing!.send({ to, subject, text, html: textToHtml(text), threadRef: thread.threadRef });
    } catch (error) {
      onError(error);
      throw new Refusal(502, 'The email wasn’t sent. Please try again.');
    }
    try {
      const saved = await saveReply(messages, { at: now(), kind, to, subject, text, sourceRef: sent?.sourceRef ?? null, threadRef: sent?.threadRef ?? thread.threadRef }, 'you replied');
      return reply({ sent: true, status: saved.status }, 201);
    } catch (error) {
      onError(error);
      throw new Refusal(500, 'The email was sent, but it couldn’t be saved here. Don’t send it again.');
    }
  }

  async function change(contact: ContactRef, action: string, method: string, request: Request, params: URLSearchParams): Promise<Response> {
    const at = now();
    switch (`${method} ${action}`) {
      case 'POST open':
        return reply({ status: await moveTo(await existing(contact), ['new'], 'needs-reply', 'opened') });
      case 'PATCH status': {
        const { status } = await readBody(request);
        if (!isStatus(status)) throw new Refusal(422, 'Choose a valid status.');
        if (status === 'spam') requireFeature('spam');
        return reply({ status: await moveTo(await existing(contact), STATUSES, status, 'set by you') });
      }
      case 'POST notes': {
        requireFeature('notes');
        const text = field(await readBody(request), 'text', LIMITS.note, 'A note');
        if (!text) throw new Refusal(422, 'Write the note first.');
        const event = await store.insertEvent({ messageId: latestOf(await existing(contact)).id, at, kind: 'note', text });
        return reply({ note: { type: 'event', id: event.id, at: event.at, kind: event.kind, text: event.text } }, 201);
      }
      case 'PUT next-action': {
        requireFeature('nextActions');
        const text = cleanLine(field(await readBody(request), 'text', LIMITS.nextAction, 'A next action'), LIMITS.nextAction);
        const messages = await existing(contact);
        if (text !== summarize(messages).nextAction) {
          await store.setNextAction(ids(messages), text);
          await store.insertEvent({ messageId: latestOf(messages).id, at, kind: 'next-action', text: text || '(cleared)' });
        }
        return reply({ nextAction: text });
      }
      case 'POST replies':
        return sendReply(contact, await readBody(request));
      case 'POST trash':
        requireFeature('trash');
        await store.setDeleted(ids(await existing(contact)), at);
        return reply({ ok: true });
      case 'POST restore':
        requireFeature('trash');
        await store.setDeleted(ids(await existing(contact, true)), null);
        return reply({ ok: true });
      case 'DELETE ':
        requireFeature('trash');
        if (params.get('trash') !== '1') throw new Refusal(409, 'Move this conversation to the trash first.');
        await store.deleteMessages(ids(await existing(contact, true)));
        return reply({ ok: true });
      default:
        throw new Refusal(405, 'That isn’t something the messenger can do.');
    }
  }

  async function emptyTrash(): Promise<Response> {
    requireFeature('trash');
    return reply({ deleted: await deleteTrash() });
  }
  async function deleteTrash(deletedBefore?: string): Promise<number> {
    let deleted = 0;
    let previous = '';
    for (;;) {
      const rows = await store.listMessages({ trashed: true, limit: settings.scanLimit, deletedBefore });
      // Checked again, because this can't be undone: an adapter that ignores the filters must not lose live messages.
      const gone = rows.filter((row) => row.deletedAt !== null && (!deletedBefore || row.deletedAt < deletedBefore));
      if (!gone.length) return deleted;
      if (gone[0]!.id === previous) throw new Error('The store did not delete a trashed message.');
      previous = gone[0]!.id;
      await store.deleteMessages(ids(gone));
      deleted += gone.length;
      if (rows.length < settings.scanLimit) return deleted;
    }
  }

  async function checkSignIn(request: Request): Promise<void> {
    if (typeof signIn !== 'function') throw new Refusal(403, 'This site has no sign-in check for the messenger, so it is closed.');
    const result = await signIn(request);
    if (result === 'signed-out') throw new Refusal(401, 'Sign in to read messages.');
    if (result !== 'allowed') throw new Refusal(403, 'Your account can’t read these messages.');
  }

  async function route(request: Request, url: URL): Promise<Response> {
    await checkSignIn(request);
    const method = request.method;
    // A write must come from the site itself, so another website can't use the owner's sign-in.
    const origin = request.headers.get('origin');
    if (method !== 'GET' && origin !== url.origin && !(origin && settings.trustedOrigins.includes(origin))) {
      throw new Refusal(403, 'Please make changes from this website.');
    }
    const path = url.pathname.slice(basePath.length);
    if (path === '/conversations' && method === 'GET') return reply(await list(url.searchParams));
    if (path === '/trash' && method === 'DELETE') return emptyTrash();
    const match = /^\/conversations\/([^/]+)(?:\/([a-z-]+))?$/.exec(path);
    let contact: ContactRef | null = null;
    try { contact = match && parseKey(decodeURIComponent(match[1]!)); } catch { /* a malformed key matches nobody */ }
    if (!match || !contact) throw new Refusal(404, 'Not found.');
    if (method === 'GET' && !match[2]) return reply(await detail(contact, url.searchParams.get('trash') === '1'));
    return change(contact, match[2] ?? '', method, request, url.searchParams);
  }

  async function receive(input: IncomingMessage): Promise<StoredMessage | null> {
    const email = normalizeEmail(input.email).slice(0, LIMITS.email) || null;
    const phone = cleanLine(input.phone ?? '', LIMITS.phone) || null;
    let text = cleanText(input.text);
    if (text.length > LIMITS.message) text = `${text.slice(0, LIMITS.message).trimEnd()}\n\n[Message shortened.]`;
    // Spam follows the person, even when their earlier messages are in the trash.
    let status: Status = 'new';
    if (email || phoneDigits(phone)) {
      const contact = contactOf({ id: '', email, phone });
      const earlier = oldestFirst([...(await messagesOf(contact, false)), ...(await messagesOf(contact, true))]);
      status = arrivalStatus(earlier[earlier.length - 1]?.status);
    }
    return store.insertMessage({
      at: input.at ? new Date(input.at).toISOString() : now(),
      name: cleanLine(input.name, LIMITS.name) || email || phone || 'Unknown',
      email, phone, topic: cleanLine(input.topic ?? '', LIMITS.topic), text, channel: input.channel, status,
      sourceRef: input.sourceRef ?? null, threadRef: input.threadRef ?? null,
    });
  }

  async function recordSentEmail(sent: SentEmail): Promise<boolean> {
    const to = normalizeEmail(sent.to);
    const messages = to ? await messagesOf({ by: 'email', value: to }, false) : [];
    if (!messages.length) return false;
    const { saved } = await saveReply(messages, {
      at: new Date(sent.at).toISOString(), kind: sent.kind ?? 'reply', to, subject: cleanLine(sent.subject, LIMITS.subject),
      text: cleanText(sent.text).slice(0, LIMITS.reply), sourceRef: sent.sourceRef, threadRef: sent.threadRef ?? null,
    }, 'you replied by email');
    return saved;
  }

  return {
    async handle(request) {
      const url = new URL(request.url);
      if (url.pathname !== basePath && !url.pathname.startsWith(`${basePath}/`)) return null;
      try {
        return await route(request, url);
      } catch (error) {
        if (error instanceof Refusal) return reply({ error: error.message }, error.status);
        onError(error);
        return reply({ error: 'Something went wrong. Please try again.' }, 500);
      }
    },
    receive,
    recordSentEmail,
    async sync() {
      if (!incoming) return { received: 0, sent: 0 };
      const mail = await incoming.fetch();
      const result = { received: 0, sent: 0 };
      // Oldest first, and what people wrote before what the owner answered, so each reply finds the message it answers.
      for (const message of [...mail.received].sort((a, b) => Date.parse(a.at ?? '') - Date.parse(b.at ?? '') || 0)) if (await receive(message)) result.received++;
      for (const email of [...mail.sent].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) if (await recordSentEmail(email)) result.sent++;
      return result;
    },
    async purgeTrash() {
      return features.trash ? deleteTrash(new Date(Date.now() - settings.trashDays * 86_400_000).toISOString()) : 0;
    },
  };
}
