/** The messenger's rules: grouping, statuses, search and sorting. Pure, so screens and servers share them. */
import { STATUSES, type ContactRef, type Conversation, type MailboxEmail, type MailLabel, type QuickReply, type Status, type StoredEvent, type StoredMessage, type ReceivedFile, type StoredReply, type TimelineItem } from './types.js';

export const STATUS_LABELS: Record<Status, string> = {
  new: 'New',
  'needs-reply': 'Needs reply',
  replied: 'Replied',
  closed: 'Closed',
  spam: 'Spam',
};

/** Statuses that still owe the person an answer. */
export const OPEN_STATUSES: readonly Status[] = ['new', 'needs-reply'];

export const LIMITS = { name: 100, email: 254, phone: 40, topic: 200, message: 20_000, subject: 200, reply: 20_000, note: 5_000, nextAction: 280, label: 100, labelRead: 300, search: 100, templateName: 80, templateBody: 50_000, detail: 2_000, batch: 50 } as const;

const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[A-Za-z]{2,}$/;
const PREVIEW_LENGTH = 160;

export const isEmail = (value: string): boolean => value.length <= LIMITS.email && EMAIL.test(value);
export const normalizeEmail = (value: string | null | undefined): string => (value ?? '').trim().toLowerCase();
export const phoneDigits = (value: string | null | undefined): string => (value ?? '').replace(/\D/g, '');

/**
 * The `channel` of a stored message that nobody sent: it holds the place of a conversation the owner started with an email.
 * The email itself is stored as a reply.
 */
export const STARTED = 'messenger:started';
export const isStarted = (message: Pick<StoredMessage, 'channel'>): boolean => message.channel === STARTED;
/** What this person really wrote. */
export const written = <T extends Pick<StoredMessage, 'channel'>>(messages: readonly T[]): T[] => messages.filter((row) => !isStarted(row));

/** Who a message is from: email first, then phone, then the message alone. */
export function contactOf(message: Pick<StoredMessage, 'id' | 'email' | 'phone'>): ContactRef {
  const email = normalizeEmail(message.email);
  if (email) return { by: 'email', value: email };
  const phone = phoneDigits(message.phone);
  if (phone) return { by: 'phone', value: phone };
  return { by: 'message', value: message.id };
}

export const contactKey = (contact: ContactRef): string => `${contact.by}:${contact.value}`;
export const conversationKey = (message: Pick<StoredMessage, 'id' | 'email' | 'phone'>): string => contactKey(contactOf(message));

/** Reads a key back into a contact; null when it isn't one this package writes. */
export function parseKey(key: string): ContactRef | null {
  const split = key.indexOf(':');
  const by = key.slice(0, split);
  const value = key.slice(split + 1);
  if (split < 1 || !value) return null;
  if (by === 'email') return value === normalizeEmail(value) ? { by, value } : null;
  if (by === 'phone') return value === phoneDigits(value) ? { by, value } : null;
  return by === 'message' ? { by, value } : null;
}

const byTime = (a: { at: string; id: string }, b: { at: string; id: string }): number => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
export const oldestFirst = <T extends { at: string; id: string }>(rows: readonly T[]): T[] => [...rows].sort(byTime);

/** New while any message is new, otherwise the latest message's status. Expects oldest first. */
export function conversationStatus(statuses: readonly Status[]): Status {
  return statuses.includes('new') ? 'new' : (statuses[statuses.length - 1] ?? 'new');
}

/** Status of a message arriving now. Anything new needs attention, except from someone already marked as spam. */
export const arrivalStatus = (latest: Status | undefined): Status => (latest === 'spam' ? 'spam' : 'new');

/** Why a status changed, as the history saves it. */
export type StatusReason = 'opened' | 'set by you' | 'you replied' | 'you replied by email' | 'automatic reply' | 'message deleted' | 'message restored' | 'undone';

/** History line for a status change, for example "New → Needs reply (opened)". */
export const statusChange = (from: Status, to: Status, why: StatusReason): string => `${STATUS_LABELS[from]} → ${STATUS_LABELS[to]} (${why})`;

/** What a history line says the conversation moved to, and why, so a screen can show both in the site's words. Null for any other text. */
export function readStatusChange(text: string): { status: Status; why: string } | null {
  const [, label, why = ''] = / → (.+) \(([^()]*)\)$/.exec(text) ?? [];
  const status = STATUSES.find((one) => STATUS_LABELS[one] === label);
  return status ? { status, why } : null;
}

const unique = (values: readonly string[]): string[] => [...new Set(values.filter(Boolean))];
const newest = <T>(rows: readonly StoredMessage[], pick: (row: StoredMessage) => T): T | undefined => {
  for (let i = rows.length - 1; i >= 0; i--) {
    const value = pick(rows[i]!);
    if (value) return value;
  }
  return undefined;
};

/** One conversation from its messages. `lastReplyAt` is the owner's latest email in it. */
export function summarize(messages: readonly StoredMessage[], lastReplyAt: string | null = null): Conversation {
  const rows = oldestFirst(messages);
  const latest = rows[rows.length - 1];
  if (!latest) throw new Error('A conversation needs at least one message.');
  return {
    key: conversationKey(latest),
    name: latest.name,
    email: newest(rows, (row) => row.email) ?? null,
    phone: newest(rows, (row) => row.phone) ?? null,
    status: conversationStatus(rows.map((row) => row.status)),
    topic: latest.topic,
    topics: unique(rows.map((row) => row.topic)),
    channels: unique(written(rows).map((row) => row.channel)),
    preview: (latest.text || (latest.files ?? []).map(({ name }) => name).join(', ')).replace(/\s+/g, ' ').trim().slice(0, PREVIEW_LENGTH),
    previewIsYours: isStarted(latest),
    lastAt: lastReplyAt && lastReplyAt > latest.at ? lastReplyAt : latest.at,
    waitingSince: rows.find((row) => OPEN_STATUSES.includes(row.status))?.at ?? null,
    messageCount: written(rows).length,
    newCount: rows.filter((row) => row.status === 'new').length,
    nextAction: newest(rows, (row) => row.nextAction) ?? '',
    labels: unique(rows.flatMap((row) => row.labels ?? [])).sort(),
    // The first to go, when they were trashed at different times.
    deletedAt: rows.reduce<string | null>((first, { deletedAt }) => (deletedAt && (!first || deletedAt < first) ? deletedAt : first), null),
  };
}

export function groupMessages(messages: readonly StoredMessage[]): Map<string, StoredMessage[]> {
  const groups = new Map<string, StoredMessage[]>();
  for (const message of messages) {
    const key = conversationKey(message);
    const group = groups.get(key);
    if (group) group.push(message);
    else groups.set(key, [message]);
  }
  return groups;
}

/** True when any message in the conversation matches. A search with 3 or more digits also matches phone numbers however they were typed. */
export function matchesSearch(messages: readonly StoredMessage[], query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const digits = /^[\d\s()+.-]+$/.test(q) ? phoneDigits(q) : '';
  return messages.some((row) =>
    [row.name, row.email, row.phone, row.topic, row.text, row.nextAction].some((value) => (value ?? '').toLowerCase().includes(q))
    || (digits.length >= 3 && phoneDigits(row.phone).includes(digits)));
}

/** Finds a label by its name. Mailboxes don't allow two that differ only in capitals. */
export const labelNamed = (labels: readonly MailLabel[], name: string): MailLabel | undefined =>
  (name.trim() ? labels.find((label) => label.name.trim().toLowerCase() === name.trim().toLowerCase()) : undefined);

const NOT_PERSONAL: readonly unknown[] = ['promotions', 'social', 'updates'];
/** Whether an email shows in the messenger: personal email in the inbox, and anything the owner picked with a label, except spam and trash. */
export const showsEmail = (email: Pick<MailboxEmail, 'place' | 'category' | 'labels'>, picked: MailLabel | undefined): boolean =>
  email.place !== 'gone' && ((picked !== undefined && email.labels.includes(picked.id)) || (email.place === 'inbox' && !NOT_PERSONAL.includes(email.category)));

/** The name to show for an email's sender. Anyone can call themselves anything, so a name that looks like another address is not used. */
export const senderName = (name: string, email: string): string => (name.normalize('NFKC').includes('@') && normalizeEmail(name) !== normalizeEmail(email) ? normalizeEmail(email) : name);

export const SORTS = ['recent', 'oldest', 'name', 'waiting'] as const;
export type Sort = (typeof SORTS)[number];
/** The parts of a conversation its place in the list depends on. */
export type SortPoint = Pick<Conversation, 'key' | 'name' | 'lastAt' | 'waitingSince'>;

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const recent = (a: SortPoint, b: SortPoint): number => compare(b.lastAt, a.lastAt) || compare(a.key, b.key);
const COMPARE: Record<Sort, (a: SortPoint, b: SortPoint) => number> = {
  recent,
  oldest: (a, b) => compare(a.lastAt, b.lastAt) || compare(a.key, b.key),
  name: (a, b) => compare(a.name.toLowerCase(), b.name.toLowerCase()) || compare(a.key, b.key),
  // Whoever has waited longest first, then everyone else by latest activity.
  waiting: (a, b) => {
    if (a.waitingSince && b.waitingSince) return compare(a.waitingSince, b.waitingSince) || compare(a.key, b.key);
    return a.waitingSince ? -1 : b.waitingSince ? 1 : recent(a, b);
  },
};
export const compareConversations = (sort: Sort): ((a: SortPoint, b: SortPoint) => number) => COMPARE[sort];

/**
 * Messages, replies and history in one list, oldest first. At the same moment: message, reply, history. A conversation the owner
 * started shows that email once: as the stored reply, or from its place when the reply is missing. Files are left out without
 * `canOpen`, which says whether one that came with a message can be opened here.
 */
export function buildTimeline(messages: readonly StoredMessage[], replies: readonly StoredReply[], events: readonly StoredEvent[], canOpen?: ((message: StoredMessage, file: ReceivedFile) => boolean) | null): TimelineItem[] {
  const rank = { message: 0, reply: 1, event: 2 } as const;
  const lost = messages.filter((row) => isStarted(row) && !replies.some((reply) => reply.subject === row.topic));
  const items: TimelineItem[] = [
    ...lost.map((row) => ({ type: 'reply' as const, id: `started:${row.id}`, at: row.at, kind: 'reply' as const, to: row.email ?? '', subject: row.topic, text: row.text })),
    ...oldestFirst(written(messages)).map((row) => ({ type: 'message' as const, id: row.id, at: row.at, topic: row.topic, text: row.text, channel: row.channel, emailed: row.threadRef !== null, ...(canOpen && row.files?.length && { files: row.files.map((file) => ({ ...file, canOpen: canOpen(row, file) })) }) })),
    ...oldestFirst(replies).map((row) => ({ type: 'reply' as const, id: row.id, at: row.at, kind: row.kind, to: row.to, subject: row.subject, text: row.text, ...(canOpen && row.files?.length && { files: row.files }) })),
    ...oldestFirst(events).map((row) => ({ type: 'event' as const, id: row.id, at: row.at, kind: row.kind, text: row.text })),
  ];
  return items.sort((a, b) => compare(a.at, b.at) || rank[a.type] - rank[b.type]);
}

const reSubject = (subject: string): string => (/^re:/i.test(subject) ? subject : `Re: ${subject || 'your message'}`).slice(0, LIMITS.subject);

/** The thread a reply goes into and the subject that keeps it there (mail services split a thread when the subject changes). */
export function replyThread(messages: readonly StoredMessage[], replies: readonly StoredReply[]): { threadRef: string | null; subject: string } {
  const rows = oldestFirst(messages);
  const emailed = rows.filter((row) => row.threadRef).pop();
  if (emailed) return { threadRef: emailed.threadRef, subject: reSubject(emailed.topic) };
  // A form message has no thread until the first email to that person starts one.
  const started = oldestFirst(replies).find((row) => row.threadRef);
  if (started) return { threadRef: started.threadRef, subject: reSubject(started.subject) };
  return { threadRef: null, subject: reSubject(rows[rows.length - 1]?.topic ?? '') };
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (char) => ESCAPES[char]!);

/** Typed text as paragraphs: blank lines split them, and nothing typed can become markup. */
export const paragraphs = (text: string): string =>
  text.trim().split(/\n{2,}/).map((part) => `<p style="margin:0 0 14px">${escapeHtml(part).replace(/\n/g, '<br>')}</p>`).join('');

/** Paragraphs as simple email HTML, for a site without a company look. */
export const plainLook = (content: string): string => `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55">${content}</div>`;
export const textToHtml = (text: string): string => plainLook(paragraphs(text));

/** A detail in a template: `{{first_name}}`, or `{{note?}}` when it may stay empty. */
const DETAIL = /\{\{\s*(\w+)(\?)?\s*\}\}/g;

/** Replaces every detail in a text. `literal` gets the text between them. */
export function fillDetails(text: string, value: (name: string, optional: boolean) => string, literal: (part: string) => string = (part) => part): string {
  let filled = '';
  let from = 0;
  for (const match of text.matchAll(DETAIL)) {
    filled += literal(text.slice(from, match.index)) + value(match[1]!.toLowerCase(), match[2] === '?');
    from = match.index + match[0].length;
  }
  return filled + literal(text.slice(from));
}

/** True when a detail is written in a way that can't be filled in, like `{{first name}}`, and would reach the person as it is. */
export const hasBrokenDetail = (text: string): boolean => /\{\{|\}\}/.test(fillDetails(text, () => ''));

/** A readable name for a detail: "First name" for `first_name`. */
export function detailLabel(name: string): string {
  const words = name.replace(/_/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The first name, when it looks like a name. Names are typed by strangers, so a link or any other text gives "". */
export function safeFirstName(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? '';
  return /^\p{L}[\p{L}\p{M}'’-]{0,29}$/u.test(first) ? first : '';
}

/** Used unless the site sets its own. */
export const QUICK_REPLIES: readonly QuickReply[] = [
  { id: 'received', label: 'Got it', text: 'Hi {{first_name}},\n\nThank you for your message. I’ve received it and will reply soon.' },
  { id: 'today', label: 'Reply today', text: 'Hi {{first_name}},\n\nThank you for your message. I’ll reply by the end of the day.' },
  { id: 'reviewing', label: 'Reviewing now', text: 'Hi {{first_name}},\n\nThank you for sending this. I’m looking at it now and will follow up shortly.' },
];

/** A link the screens may open: `https:` only, so nothing stored can run code. */
export function isWebLink(value: unknown): value is string {
  if (typeof value !== 'string' || !/^https:\/\/\S+$/i.test(value)) return false;
  try { return Boolean(new URL(value).hostname); } catch { return false; }
}

const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
/** Text on one line, without control characters, cut to `limit`. */
export const cleanLine = (value: string, limit: number): string => value.replace(/\s+/g, ' ').replace(CONTROL, '').trim().slice(0, limit).trim();
/** Text that may span lines, without control characters. */
export const cleanText = (value: string): string => value.replace(/\r\n?/g, '\n').replace(CONTROL, '').trim();
