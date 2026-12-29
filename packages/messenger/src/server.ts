/** `@gemsforge/messenger/server`: the messenger a site runs in its Worker. */
import { buildEmail, editableEmail, lookDetails, type BuiltEmail, type Details, type EmailSource } from './email.js';
import { FILE_TYPES, MAX_FILES, MAX_FILE_BYTES, cleanFileName, downloadHeader, fileSize, fileType, isAllowedType, isWhatItSays, mediaType, type FileRules } from './files.js';
import {
  LIMITS, OPEN_STATUSES, QUICK_REPLIES, SORTS, arrivalStatus, buildTimeline, cleanLine, cleanText, compareConversations, contactKey, contactOf, conversationKey, conversationStatus,
  STARTED, detailLabel, groupMessages, hasBrokenDetail, isEmail, isStarted, isWebLink, labelNamed, matchesSearch, normalizeEmail, oldestFirst, parseKey, phoneDigits, replyThread, safeFirstName, senderName, showsEmail, statusChange, summarize, written, type Sort, type SortPoint, type StatusReason,
} from './rules.js';
import {
  STATUSES, TEMPLATE_FORMATS, TEMPLATE_STATUSES,
  type BatchResult, type BatchUndo, type CompanyLook, type ContactRef, type FileInfo, type OutgoingFile, type ReceivedFile, type Conversation, type ConversationDetail, type ConversationList, type Features, type IncomingMessage, type LabelChange, type MailLabel, type MessengerConfig, type NewEmailPreview, type NewReply, type NewTemplate, type ReplyKind, type ReplyPreview, type SentEmail,
  type Settings, type Status, type StoredMessage, type StoredTemplate, type TemplateFormat, type TemplateList, type TemplatePreview, type Unchanged,
} from './types.js';

export interface Messenger {
  /** Answers a request under `basePath`; null for any other path, so the site can carry on routing. */
  handle(request: Request): Promise<Response | null>;
  /** Stores a message from a form or mailbox. Returns null when its `sourceRef` is already stored. */
  receive(message: IncomingMessage): Promise<StoredMessage | null>;
  /** Stores an email the owner sent elsewhere. False when it is already stored or the person has no conversation. */
  recordSentEmail(email: SentEmail): Promise<boolean>;
  /** Reads the site's mailbox, with its labels. Call it from a scheduled job. Safe to run again after it failed, and while another one runs. */
  sync(): Promise<{ received: number; sent: number }>;
  /** Deletes messages that have been in the trash for `trashDays`. Call it from a scheduled job. */
  purgeTrash(): Promise<number>;
  /**
   * Answers someone automatically, in the company look. Call it from the contact form or a scheduled job. False, and nothing
   * is sent, unless the owner has automatic replies on and this person is new: not spam, not opened or answered yet, and not
   * already answered automatically in the last 24 hours. False too when their latest message is an email that shows only because
   * the whole inbox is connected. Also false when sending fails, which `onError` gets. `text` may hold
   * details, for example `Hi {{first_name}},`; one the site doesn't know throws. Call it once for each message: two calls at
   * the same moment can both send.
   */
  autoReply(reply: { to: string; text: string; subject?: string }): Promise<boolean>;
}

const FEATURES_OFF: Features = { replies: false, notes: false, nextActions: false, trash: false, spam: false, templates: false, quickReplies: false, autoReplies: false, labels: false, batch: false, newEmails: false, attachments: false };
const DEFAULTS: Settings = { basePath: '/api/messenger', pageSize: 100, scanLimit: 2000, trashDays: 30, trustedOrigins: [], pickedLabel: '', newEmailsPerHour: 20, maxFileBytes: MAX_FILE_BYTES, fileTypes: FILE_TYPES };
const MAX_BODY = 200_000;
/** An undo names every message it changes, and a conversation can have hundreds. */
const MAX_UNDO = 2_000_000;
/** How many conversations of a batch are changed at the same moment. */
const BATCH_STEP = 5;
const UNKNOWN_PROBLEM = 'Something went wrong. Please try again.';
const SENT_NOT_SAVED = 'The email was sent, but it couldn’t be saved here. Don’t send it again.';
const HEADERS = { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow', 'x-content-type-options': 'nosniff' };

/** An answer the person can act on. Anything else thrown becomes a plain "Something went wrong". */
class Refusal extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}
const notFound = (): Refusal => new Refusal(404, 'That conversation no longer exists.');
const reply = (body: unknown, status = 200): Response => Response.json(body, { status, headers: HEADERS });

/** Part of a path. A malformed one becomes "", which matches nothing. */
function safeDecode(value: string): string {
  try { return decodeURIComponent(value); } catch { return ''; }
}
const isStatus = (value: unknown): value is Status => (STATUSES as readonly unknown[]).includes(value);
const ids = (messages: readonly StoredMessage[]): string[] => messages.map((message) => message.id);
const byTime = <T extends { at?: string }>(rows: readonly T[]): T[] => [...rows].sort((a, b) => Date.parse(a.at ?? '') - Date.parse(b.at ?? '') || 0);
const latestOf = (messages: readonly StoredMessage[]): StoredMessage => messages[messages.length - 1]!;

/** A short code for a value: the same value always gets the same one. */
async function fingerprint(value: unknown): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value)));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

const readBody = async (request: Request, limit = MAX_BODY): Promise<Record<string, unknown>> => parseBody(await request.text(), limit);
function parseBody(text: string, limit = MAX_BODY): Record<string, unknown> {
  if (text.length > limit) throw new Refusal(413, 'That is too long.');
  let body: unknown = null;
  try { body = JSON.parse(text); } catch { /* refused below */ }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new Refusal(400, 'Send the change as JSON.');
  return body as Record<string, unknown>;
}

/** The start of a request's body, or null once it is longer than `limit`: nothing more of it is read then. */
async function readBytes(request: Request, limit: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const reader = request.body?.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (let part; reader && !(part = await reader.read()).done;) {
    size += part.value.length;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    parts.push(part.value);
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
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
  const { store, signIn, outgoing, incoming, mailbox } = config;
  const features: Features = { ...FEATURES_OFF, ...config.features };
  const settings: Settings = { ...DEFAULTS, ...config.settings };
  const basePath = settings.basePath.replace(/\/+$/, '');
  const onError = config.onError ?? ((error: unknown) => console.error('messenger', error));
  const needs = (feature: keyof Features, setting: keyof MessengerConfig): void => {
    if (features[feature] && !config[setting]) throw new Error(`Messenger: ${feature} is on, so set \`${setting}\`.`);
  };
  needs('replies', 'outgoing');
  needs('templates', 'templates');
  needs('templates', 'look');
  needs('autoReplies', 'outgoing');
  needs('autoReplies', 'autoRepliesOn');
  needs('labels', 'mailbox');
  if (mailbox && !store.labels) throw new Error('Messenger: `mailbox` is set, so the store needs `labels`.');
  needs('newEmails', 'outgoing');
  if (features.newEmails && !store.newEmails) throw new Error('Messenger: newEmails is on, so the store needs `newEmails`.');
  const fileRules: FileRules = { maxBytes: settings.maxFileBytes, types: [...settings.fileTypes] };
  // A site can only be stricter than the package.
  if (!(fileRules.maxBytes > 0 && fileRules.maxBytes <= MAX_FILE_BYTES)) throw new Error(`Messenger: \`maxFileBytes\` can be from 1 to ${MAX_FILE_BYTES}.`);
  const otherType = fileRules.types.find((type) => !FILE_TYPES.includes(type));
  if (otherType !== undefined) throw new Error(`Messenger: \`fileTypes\` can’t have \`${otherType}\`, only ${FILE_TYPES.join(', ')}.`);
  const fileSources = [mailbox, incoming].filter((source) => source?.readFile);
  if (features.attachments && !fileSources.length && !outgoing?.sendsFiles) {
    throw new Error('Messenger: attachments is on, so set `readFile` in `mailbox` or `incoming`, or `sendsFiles` in `outgoing`.');
  }
  const quickReplies = config.quickReplies ?? QUICK_REPLIES;
  /** The site's answer to a yes or no question. A check that fails counts as no, so the inbox still opens. */
  async function isTrue(check: () => boolean | Promise<boolean>): Promise<boolean> {
    try {
      return (await check()) === true;
    } catch (error) {
      onError(error);
      return false;
    }
  }
  const emailConnected = async (): Promise<boolean> => (config.emailConnected ? isTrue(config.emailConnected) : true);
  const now = (): string => new Date().toISOString();
  const daysAgo = (days: number): string => new Date(Date.now() - days * 86_400_000).toISOString();
  /** Past its time in the trash, a message is gone for the owner, even when the scheduled job hasn't deleted it yet. */
  const inTime = (row: StoredMessage): boolean => row.deletedAt === null || row.deletedAt >= daysAgo(settings.trashDays);

  function requireFeature(name: keyof Features): void {
    if (features[name] !== true) throw new Refusal(403, 'This feature is not turned on for this site.');
  }

  /** One contact's messages, oldest first. The key is checked again here, so an adapter that matches loosely can't mix people. */
  async function messagesOf(contact: ContactRef, trashed: boolean): Promise<StoredMessage[]> {
    const key = contactKey(contact);
    return oldestFirst((await store.findMessages(contact, { trashed })).filter((row) => conversationKey(row) === key && (row.deletedAt !== null) === trashed));
  }
  async function existing(contact: ContactRef, trashed = false): Promise<StoredMessage[]> {
    const messages = (await messagesOf(contact, trashed)).filter(inTime);
    if (!messages.length) throw notFound();
    return messages;
  }

  /**
   * This person's messages in the trash. A status or next action belongs to the whole conversation, so these follow along,
   * and one that is restored fits in again.
   */
  const inTrash = async (messages: StoredMessage[]): Promise<StoredMessage[]> => (features.trash ? messagesOf(contactOf(messages[0]!), true) : []);
  /** Sending takes a moment. Without what went to the trash meanwhile, unless everything did. */
  async function stillHere(messages: StoredMessage[]): Promise<StoredMessage[]> {
    const here = new Set(ids(await messagesOf(contactOf(messages[0]!), false)));
    const left = messages.filter((row) => here.has(row.id));
    return left.length ? left : messages;
  }

  /** Moves messages to a status and writes one line of history. Returns the conversation's status afterwards. */
  async function moveTo(messages: StoredMessage[], from: readonly Status[], to: Status, why: StatusReason): Promise<Status> {
    const before = conversationStatus(messages.map((row) => row.status));
    const moving = messages.filter((row) => from.includes(row.status) && row.status !== to);
    if (!moving.length) return before;
    await store.setStatus(ids(moving), to);
    const after = conversationStatus(messages.map((row) => (moving.includes(row) ? to : row.status)));
    if (after !== before) await store.insertEvent({ messageId: latestOf(messages).id, at: now(), kind: 'status', text: statusChange(before, after, why) });
    return after;
  }

  /** Stores a sent email and, for a real reply, marks what it answers as Replied, when it has one of the statuses in `from`. */
  async function saveReply(messages: StoredMessage[], sent: Omit<NewReply, 'messageId'>, why: StatusReason, from: readonly Status[] = OPEN_STATUSES): Promise<{ saved: boolean; status: Status }> {
    const status = conversationStatus(messages.map((row) => row.status));
    const answered = messages.filter((row) => row.at <= sent.at);
    const saved = await store.insertReply({ ...sent, messageId: (answered[answered.length - 1] ?? messages[0]!).id });
    if (!saved) return { saved: false, status };
    checkFilesKept(sent.files, saved.files);
    if (sent.kind !== 'reply' || !answered.length) return { saved: true, status };
    const alsoAnswered = (await inTrash(messages)).filter((row) => row.at <= sent.at && from.includes(row.status));
    if (alsoAnswered.length) await store.setStatus(ids(alsoAnswered), 'replied');
    // A message that arrived after the email was sent is still owed an answer, so it keeps its status.
    const later = messages.filter((row) => row.at > sent.at);
    const after = await moveTo(answered, from, 'replied', why);
    return { saved: true, status: later.length ? conversationStatus([after, ...later.map((row) => row.status)]) : after };
  }

  async function list(params: URLSearchParams): Promise<ConversationList | Unchanged> {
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
    const label = params.get('label');
    if (label) requireFeature('labels');
    const since = isoParam(params, 'since');
    const until = isoParam(params, 'until');
    const cursor = parseCursor(params.get('cursor'));
    // A screen with more than one page loaded asks for all of it again, so nothing falls between two pages.
    const loaded = Math.min(Math.trunc(Number(params.get('rows'))) || 0, settings.scanLimit);

    const read = (inTrash: boolean) => store.listMessages({ trashed: inTrash, limit: settings.scanLimit + 1 });
    const [active, everTrashed, replies, connected, labels] = await Promise.all([
      read(false), features.trash ? read(true) : [], store.latestReplies({ trashed }), emailConnected(), features.labels ? store.labels!.listLabels() : [],
    ]);
    const trash = everTrashed.filter(inTime);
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
      .filter(({ row }) => (!topic || row.topics.includes(topic)) && (!channel || row.channels.includes(channel)) && (!label || row.labels.includes(label)))
      .filter(({ row }) => (!since || row.lastAt >= since) && (!until || row.lastAt < until))
      .filter(({ messages }) => matchesSearch(messages, query))
      .map(({ row }) => row)
      .filter((row) => !cursor || order(row, cursor) > 0)
      .sort(order);
    const page = matches.slice(0, Math.max(settings.pageSize, loaded));
    const values = (pick: (row: Conversation) => string[]) => [...new Set(everyone.flatMap(({ row }) => pick(row)))].sort();
    const opened = params.get('open');
    const answer: Omit<ConversationList, 'version'> = {
      conversations: page,
      open: (opened && everyone.find(({ row }) => row.key === opened)?.row) || null,
      nextCursor: matches.length > page.length ? writeCursor(page[page.length - 1]!) : null,
      counts,
      topics: values((row) => row.topics),
      channels: values((row) => row.channels),
      labels: labels.map(({ id, name }) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'en') || (a.id < b.id ? -1 : 1)),
      truncated: rows.length > settings.scanLimit,
      emailConnected: connected,
      trashDays: settings.trashDays,
      features,
    };
    const version = await fingerprint(answer);
    return params.get('known') === version ? { unchanged: true } : { ...answer, version };
  }

  async function detail(contact: ContactRef, trashed: boolean): Promise<ConversationDetail> {
    if (trashed) requireFeature('trash');
    const messages = await existing(contact, trashed);
    const [replies, events, connected] = await Promise.all([store.listReplies(ids(messages)), store.listEvents(ids(messages)), emailConnected()]);
    const conversation = summarize(messages, oldestFirst(replies).pop()?.at ?? null);
    const canReply = features.replies && connected && !trashed && isEmail(normalizeEmail(conversation.email));
    return {
      conversation,
      timeline: buildTimeline(messages, replies, events, features.attachments ? (message, file) => Boolean(fileSources.length && message.sourceRef) && file.size <= fileRules.maxBytes && isAllowedType(file.name, fileRules) : null),
      replySubject: replyThread(messages, replies).subject,
      canReply,
      canDraft: canReply && Boolean(outgoing?.saveDraft),
      attach: canReply && canAttach ? fileRules : null,
      quickReplies: features.quickReplies && canReply ? quickReplies.map(({ id, label }) => ({ id, label })) : [],
      emailConnected: connected,
      trashDays: settings.trashDays,
      features,
    };
  }

  const canAttach = features.attachments && outgoing?.sendsFiles === true;
  const infoOf = (files: OutgoingFile[]): FileInfo[] => files.map(({ name, bytes }) => ({ name, size: bytes.length }));
  /** Only names and sizes the screens can show. A file in the mailbox can be called anything. */
  const cleanFiles = <T extends FileInfo>(files: readonly T[] | undefined): FileInfo[] =>
    (features.attachments ? files ?? [] : []).slice(0, MAX_FILES.listed).map(({ name, size }) => ({ name: cleanFileName(name), size: Math.max(0, Math.trunc(size) || 0) }));
  /** The site hears it when its tables don't keep the details of files. The message itself is stored, so nothing is refused. */
  function checkFilesKept(given: FileInfo[] | undefined, kept: FileInfo[] | undefined): void {
    if (given?.length && !kept?.length) onError(new Error('Messenger: attachments is on, but the store didn’t keep `files`.'));
  }

  /** A reply, with its files when it has any: then the request is a form, with the reply as JSON in `reply` and each file in `files`. */
  async function readReply(request: Request): Promise<{ body: Record<string, unknown>; files: OutgoingFile[] }> {
    const type = request.headers.get('content-type') ?? '';
    if (!/^multipart\/form-data\b/i.test(type)) return { body: await readBody(request), files: [] };
    if (!canAttach) throw new Refusal(403, 'This feature is not turned on for this site.');
    const tooLarge = (): Refusal => new Refusal(413, `Files can be up to ${fileSize(fileRules.maxBytes, 'en')} in total.`);
    // The form's own lines take some room too.
    const bytes = await readBytes(request, fileRules.maxBytes + 2 * MAX_BODY);
    if (!bytes) throw tooLarge();
    let form: FormData;
    try { form = await new Response(bytes, { headers: { 'content-type': type } }).formData(); } catch { throw new Refusal(400, 'Send the files as a form.'); }
    const [body, given] = [form.get('reply'), form.getAll('files')];
    if (typeof body !== 'string') throw new Refusal(400, 'Send the change as JSON.');
    if (given.length > MAX_FILES.sent) throw new Refusal(422, `Send up to ${MAX_FILES.sent} files at once.`);
    const files: OutgoingFile[] = [];
    let total = 0;
    for (const file of given) {
      if (typeof file === 'string') throw new Refusal(400, 'Send the files as a form.');
      const name = cleanFileName(file.name);
      if (!isAllowedType(name, fileRules)) throw new Refusal(415, `${name} can’t be sent. Allowed: ${fileRules.types.join(', ')}.`);
      if (!file.size) throw new Refusal(422, `${name} is empty.`);
      total += file.size;
      if (total > fileRules.maxBytes) throw tooLarge();
      const contents = new Uint8Array(await file.arrayBuffer());
      if (!isWhatItSays(name, contents)) throw new Refusal(415, `${name} isn’t the type of file its name says.`);
      files.push({ name, type: mediaType(fileType(name)!), bytes: contents });
    }
    const reply = parseBody(body);
    // It is sent with one press, so nothing would have shown the files first.
    if (files.length && reply.quickReply !== undefined) throw new Refusal(422, 'A quick reply can’t have files.');
    return { body: reply, files };
  }

  /** One file that came with a message, read from the mailbox now. The browser always saves it, and never shows or runs it. */
  async function openFile(contact: ContactRef, messageId: string, fileId: string, trashed: boolean): Promise<Response> {
    requireFeature('attachments');
    if (trashed) requireFeature('trash');
    const message = (await existing(contact, trashed)).find((row) => row.id === messageId);
    const file = message?.files?.find((row) => row.id === fileId);
    if (!message || !file) throw new Refusal(404, 'That file isn’t here any more.');
    if (!fileSources.length || !message.sourceRef || !isAllowedType(file.name, fileRules)) throw new Refusal(415, 'This type of file can’t be opened here. Open it in your mailbox.');
    const tooLarge = (): Refusal => new Refusal(413, 'This file is too large to open here. Open it in your mailbox.');
    if (file.size > fileRules.maxBytes) throw tooLarge();
    if (!(await emailConnected())) throw new Refusal(409, 'Email isn’t connected, so the file can’t be opened.');
    let bytes: Uint8Array | null = null;
    try {
      for (const source of fileSources) bytes ??= await source!.readFile!(message.sourceRef, file.id);
    } catch (error) {
      onError(error);
      throw new Refusal(502, 'The mailbox didn’t give the file. Please try again.');
    }
    if (!bytes) throw new Refusal(404, 'That file is no longer in your mailbox.');
    // What the email said about itself is only a claim, so what really came is checked too.
    if (bytes.length > fileRules.maxBytes) throw tooLarge();
    if (!isWhatItSays(file.name, bytes)) throw new Refusal(415, 'This file isn’t what its name says, so it wasn’t downloaded.');
    return new Response(bytes as Uint8Array<ArrayBuffer>, { headers: {
      ...HEADERS, 'content-type': 'application/octet-stream', 'content-length': String(bytes.length), 'content-disposition': downloadHeader(file.name),
      'content-security-policy': "default-src 'none'; sandbox", 'cross-origin-resource-policy': 'same-origin',
    } });
  }

  const look = async (): Promise<CompanyLook | null> => (typeof config.look === 'function' ? config.look() : config.look) ?? null;
  const person = (name: string): [string, string][] => [['first_name', safeFirstName(name)], ['name', name]];
  /** Everything that fills itself in. The site's own details win over the look's, and the person's over both. */
  async function knownDetails(style: CompanyLook | null, about: [string, string][]): Promise<Map<string, string>> {
    const own = Object.entries((await config.details?.()) ?? {}).map(([name, value]): [string, string] => [name.toLowerCase(), String(value ?? '')]);
    return new Map([...lookDetails(style), ...own, ...about]);
  }
  /** What the owner filled in for a template. */
  function givenDetails(body: Record<string, unknown>): Map<string, string> {
    const { details = {} } = body;
    if (typeof details !== 'object' || details === null || Array.isArray(details)) throw new Refusal(422, 'Send the details by name.');
    return new Map(Object.keys(details).map((name) => [name.toLowerCase(), field(details as Record<string, unknown>, name, LIMITS.detail, 'A detail')]));
  }

  async function findTemplate(id: unknown): Promise<StoredTemplate> {
    const template = (await config.templates!.listTemplates()).find((row) => row.id === id);
    if (!template) throw new Refusal(404, 'That template no longer exists.');
    return template;
  }

  interface Composed { messages: StoredMessage[]; to: string; threadRef: string | null; kind: 'reply' | 'ack'; saved: boolean; name: string; format: TemplateFormat; email: BuiltEmail; preview: string }

  /** The words a request asks for: typed, a template or a quick reply. */
  async function readSource(body: Record<string, unknown>, isNew = false): Promise<{ source: EmailSource; kind: 'reply' | 'ack'; name: string }> {
    if ([body.text, body.template, body.quickReply].filter((value) => value !== undefined).length > 1) throw new Refusal(422, 'Send one thing at a time.');
    let source: EmailSource;
    let kind = body.kind ?? 'reply';
    let name = '';
    if (body.template !== undefined) {
      requireFeature('templates');
      const template = await findTemplate(body.template);
      if (template.status !== 'on') throw new Refusal(409, 'That template is turned off.');
      source = template;
      name = template.name;
      kind = 'reply';
    } else if (body.quickReply !== undefined) {
      requireFeature('quickReplies');
      const quick = quickReplies.find((row) => row.id === body.quickReply);
      if (!quick) throw new Refusal(404, 'That quick reply no longer exists.');
      source = { subject: '', body: quick.text, format: 'text' };
      name = quick.label;
      kind = 'ack';
    } else {
      source = { subject: cleanLine(field(body, 'subject', LIMITS.subject, 'A subject'), LIMITS.subject), body: field(body, 'text', LIMITS.reply, isNew ? 'An email' : 'A reply'), format: 'text', typed: true };
      if (!source.body) throw new Refusal(422, isNew ? 'Write the email first.' : 'Write your reply first.');
    }
    if (kind !== 'reply' && kind !== 'ack') throw new Refusal(422, 'Choose reply or ack.');
    return { source, kind, name };
  }
  /** The latest thing this person wrote, for a template that repeats it. */
  const lastWords = (messages: StoredMessage[]): string => written(messages).pop()?.text ?? '';

  /** The answer a request asks for, exactly as it would be sent. */
  async function compose(contact: ContactRef, body: Record<string, unknown>): Promise<Composed> {
    requireFeature('replies');
    const { source, kind, name } = await readSource(body);
    const messages = await existing(contact);
    // Only ever to the address the conversation is with, never one from the request.
    const to = contact.by === 'email' ? contact.value : '';
    if (!isEmail(to)) throw new Refusal(422, 'This person didn’t leave an email address. Call or text them instead.');
    const thread = replyThread(messages, await store.listReplies(ids(messages)));
    const { name: who, phone, topic } = summarize(messages);
    const style = await look();
    const about: [string, string][] = [...person(who), ['email', to], ['phone', phone ?? ''], ['topic', topic], ['message', lastWords(messages)]];
    // A quick reply never stops to ask for a name.
    if (kind === 'ack' && !about[0]![1]) about[0]![1] = 'there';
    const details: Details = { known: await knownDetails(style, about), given: givenDetails(body) };
    const email = buildEmail({ ...source, ownSubject: thread.subject }, style, details);
    const preview = await fingerprint([to, email.subject, email.html, email.plain]);
    return { messages, to, threadRef: thread.threadRef, kind, saved: !source.typed, name, format: source.format, email, preview };
  }

  async function previewReply(contact: ContactRef, body: Record<string, unknown>): Promise<ReplyPreview> {
    const { to, format, preview, email: { plain: _, ...email } } = await compose(contact, body);
    return { ...email, to, format, preview };
  }

  /** An email ready to leave: filled in, just as the owner saw it, with somewhere to go. `undone` says what didn't happen. */
  async function checkFinal<T extends Composed>(composed: T, body: Record<string, unknown>, undone: string): Promise<T> {
    const { saved, email, preview } = composed;
    if (email.missing.length) throw new Refusal(422, `Fill in first: ${email.missing.map(detailLabel).join(', ')}.`);
    // A saved email goes out only as the owner saw it, so one that changed since is shown again first.
    if (saved && body.preview === undefined) throw new Refusal(409, 'Check the email first.');
    if (body.preview !== undefined && body.preview !== preview) throw new Refusal(409, 'This email has changed. Check it again.');
    if (!(await emailConnected())) throw new Refusal(409, `Email isn’t connected, so nothing was ${undone}.`);
    return composed;
  }

  async function sendReply(contact: ContactRef, body: Record<string, unknown>, files: OutgoingFile[]): Promise<Response> {
    const { messages, to, threadRef, kind, name, email } = await checkFinal(await compose(contact, body), body, 'sent');
    return reply({ sent: true, status: await deliver(messages, { to, threadRef, kind, email, text: email.text || name, files }, 'you replied') }, 201);
  }

  /** Puts the email in the owner's mailbox as a draft. Nothing was answered yet, so no status changes. */
  async function saveDraft(contact: ContactRef, body: Record<string, unknown>, files: OutgoingFile[]): Promise<Response> {
    if (!outgoing?.saveDraft) throw new Refusal(403, 'This feature is not turned on for this site.');
    const { messages, to, threadRef, kind, email } = await checkFinal(await compose(contact, body), body, 'saved');
    // Sent from the mailbox later, it would count as a real answer.
    if (kind !== 'reply') throw new Refusal(422, 'A quick reply can’t be saved as a draft.');
    let url = '';
    try {
      const draft = await outgoing.saveDraft({ to, subject: email.subject, text: email.plain, html: email.html, threadRef, ...(files.length && { files }) });
      if (isWebLink(draft?.url)) url = draft.url;
      else onError(new Error('Messenger: `saveDraft` must return an https link in `url`.'));
    } catch (error) {
      onError(error);
      throw new Refusal(502, 'The draft wasn’t saved. Please try again.');
    }
    // The draft is in the mailbox by now, so a missing history line is no reason to say it isn't.
    try {
      await store.insertEvent({ messageId: latestOf(await stillHere(messages)).id, at: now(), kind: 'draft', text: url });
    } catch (error) {
      onError(error);
    }
    return reply({ saved: true, url }, 201);
  }

  /** The one address a new email goes to. Anything that could hide a second one, or start another header, is refused, not repaired. */
  function readAddress({ to }: Record<string, unknown>): string {
    const email = typeof to === 'string' && !/\p{C}/u.test(to) ? normalizeEmail(to) : '';
    if (!isEmail(email)) throw new Refusal(422, 'Enter one email address.');
    return email;
  }
  /** A first email to someone, exactly as it would be sent. `messages` is the conversation it joins, when there is one. */
  async function composeNew(body: Record<string, unknown>): Promise<Composed> {
    requireFeature('newEmails');
    const to = readAddress(body);
    if (body.quickReply !== undefined || body.kind !== undefined) throw new Refusal(422, 'Write the email, or choose a template.');
    const { source, kind } = await readSource(body, true);
    const own = cleanLine(field(body, 'subject', LIMITS.subject, 'A subject'), LIMITS.subject);
    const contact: ContactRef = { by: 'email', value: to };
    const messages = await messagesOf(contact, false);
    const wrote = written(messages.length || !features.trash ? messages : (await messagesOf(contact, true)).filter(inTime));
    const about = wrote.length ? summarize(wrote) : null;
    const style = await look();
    const known: [string, string][] = [...person(about?.name ?? ''), ['email', to], ['phone', about?.phone ?? ''], ['topic', messages.length ? about?.topic ?? '' : ''], ['message', lastWords(messages)]];
    const details: Details = { known: await knownDetails(style, known), given: givenDetails(body) };
    const email = buildEmail({ ...source, ...(own && { subject: '', ownSubject: own }) }, style, details);
    if (!email.subject) throw new Refusal(422, 'Add a subject first.');
    const preview = await fingerprint([to, email.subject, email.html, email.plain]);
    // `saved` even when typed: a new email always goes out only as the owner saw it. It starts its own email thread.
    return { messages, to, threadRef: null, kind, saved: true, name: about?.name ?? to, format: source.format, email, preview };
  }
  async function previewNew(body: Record<string, unknown>): Promise<NewEmailPreview> {
    const { messages, to, format, preview, email: { plain: _, ...email } } = await composeNew(body);
    const joins = messages.length ? summarize(messages) : null;
    return { ...email, to, format, preview, conversation: joins && { key: joins.key, name: joins.name, status: joins.status } };
  }
  /** Sends a first email. It joins the conversation there is with this person, or starts one. */
  async function sendNew(body: Record<string, unknown>): Promise<Response> {
    const { messages, to, name, email } = await checkFinal(await composeNew(body), body, 'sent');
    const limit = settings.newEmailsPerHour;
    // Counted before it is sent, so many at the same moment can't get past the limit.
    if ((await store.newEmails!.claim(now(), new Date(Date.now() - 3_600_000).toISOString(), limit)) !== true) {
      throw new Refusal(429, `Nothing was sent. This site sends up to ${limit} new emails an hour. Try again later.`);
    }
    const sent = await sendOut({ to, threadRef: null, email });
    const contact: ContactRef = { by: 'email', value: to };
    const text = email.text.slice(0, LIMITS.reply);
    try {
      const at = now();
      // What they wrote while it was being sent is still owed an answer, and what went to the trash meanwhile stays there.
      const before = new Set(ids(messages));
      let joined = (await messagesOf(contact, false)).filter((row) => before.has(row.id));
      if (!joined.length) joined = [(await store.insertMessage({ at, name, email: to, phone: null, topic: email.subject, text, channel: STARTED, status: 'replied', sourceRef: null, threadRef: null }))!];
      // Closed and spam too: the owner wants to hear from them now.
      await saveReply(joined, { at, kind: 'reply', to, subject: email.subject, text, sourceRef: sent?.sourceRef ?? null, threadRef: sent?.threadRef ?? null }, 'you replied', STATUSES);
      return reply({ sent: true, conversation: await summaryOf(contact, false) }, 201);
    } catch (error) {
      onError(error);
      throw new Refusal(500, SENT_NOT_SAVED);
    }
  }

  async function sendOut({ to, threadRef, email, files = [] }: { to: string; threadRef: string | null; email: BuiltEmail; files?: OutgoingFile[] }): Promise<{ sourceRef?: string | null; threadRef?: string | null } | void> {
    try {
      return await outgoing!.send({ to, subject: email.subject, text: email.plain, html: email.html, threadRef, ...(files.length && { files }) });
    } catch (error) {
      onError(error);
      throw new Refusal(502, 'The email wasn’t sent. Please try again.');
    }
  }
  /** Sends one email and stores it. Refuses when it wasn't sent, or was sent but not stored. */
  async function deliver(messages: StoredMessage[], { to, threadRef, kind, email, text, files = [] }: { to: string; threadRef: string | null; kind: ReplyKind; email: BuiltEmail; text: string; files?: OutgoingFile[] }, why: StatusReason): Promise<Status> {
    const sent = await sendOut({ to, threadRef, email, files });
    try {
      const { status } = await saveReply(await stillHere(messages), {
        at: now(), kind, to, subject: email.subject, text: text.slice(0, LIMITS.reply), sourceRef: sent?.sourceRef ?? null, threadRef: sent?.threadRef ?? threadRef, ...(files.length && { files: infoOf(files) }),
      }, why);
      return status;
    } catch (error) {
      onError(error);
      throw new Refusal(500, SENT_NOT_SAVED);
    }
  }

  async function autoReply({ to: address, text, subject = '' }: { to: string; text: string; subject?: string }): Promise<boolean> {
    if (!features.autoReplies || !(await isTrue(config.autoRepliesOn!)) || !(await emailConnected())) return false;
    const to = normalizeEmail(address);
    const messages = isEmail(to) ? await messagesOf({ by: 'email', value: to }, false) : [];
    if (!messages.length || messages.some((row) => row.status === 'spam') || conversationStatus(messages.map((row) => row.status)) !== 'new') return false;
    const replies = await store.listReplies(ids(messages));
    const latest = latestOf(messages);
    // Email from the owner's whole inbox never gets one, and neither does a private thread because someone also used the form.
    const picked = mailbox && labelNamed(await store.labels!.listLabels(), settings.pickedLabel);
    const isPrivate = (row: StoredMessage): boolean => Boolean(mailbox) && row.threadRef !== null && !(picked && row.labels?.includes(picked.id));
    if (isPrivate(latest)) return false;
    if (replies.some((row) => row.at >= latest.at || (row.kind === 'auto-ack' && row.at >= daysAgo(1)))) return false;
    // With a mailbox, a stored reply can be one the owner wrote in a private thread.
    const thread = replyThread(messages.filter((row) => !isPrivate(row)), mailbox ? [] : replies);
    const style = await look();
    const known = await knownDetails(style, [['first_name', safeFirstName(latest.name) || 'there'], ['email', to]]);
    const email = buildEmail({ subject, ownSubject: thread.subject, body: text, format: 'text' }, style, { known });
    if (email.missing.length) throw new Error(`Messenger: an automatic reply needs ${email.missing.join(', ')}.`);
    try {
      await deliver(messages, { to, threadRef: thread.threadRef, kind: 'auto-ack', email, text: email.text }, 'automatic reply');
      return true;
    } catch (error) {
      // Already given to `onError`. A contact form must not fail over this; 502 means it wasn't sent.
      if (error instanceof Refusal) return error.status !== 502;
      throw error;
    }
  }

  /** Takes over the mailbox's labels: new ones, new names, and the ones that are gone. */
  async function syncLabels(): Promise<MailLabel[]> {
    // Read first, so a label made in the messenger meanwhile isn't taken for a deleted one.
    const before = await store.labels!.listLabels();
    const now = (await mailbox!.listLabels()).map(({ id, name }) => ({ id, name: cleanLine(name, LIMITS.labelRead) }));
    const gone = before.filter((label) => !now.some(({ id }) => id === label.id));
    if (gone.length) await store.labels!.deleteLabels(gone.map(({ id }) => id));
    const changed = now.filter((label) => before.find(({ id }) => id === label.id)?.name !== label.name);
    if (changed.length) await store.labels!.saveLabels(changed);
    return now;
  }
  /** The labels there are, read again when one of these emails has a label made since. */
  const labelsFor = async (held: { labels: string[] }[], known: MailLabel[]): Promise<MailLabel[]> =>
    (held.some(({ labels }) => labels.some((id) => !known.some((label) => label.id === id))) ? syncLabels() : known);
  /** Makes stored messages hold the labels their emails have in the mailbox. */
  async function takeLabels(messages: StoredMessage[], held: { sourceRef: string; labels: string[] }[], known: MailLabel[]): Promise<void> {
    const bySource = new Map(held.map((row) => [row.sourceRef, row.labels.filter((id) => known.some((label) => label.id === id))]));
    // Messages that need the same change go together.
    const changes = new Map<string, { change: LabelChange; messageIds: string[] }>();
    for (const row of messages) {
      const [now, before] = [row.sourceRef ? bySource.get(row.sourceRef) : undefined, row.labels ?? []];
      if (!now) continue;
      const change = { add: now.filter((id) => !before.includes(id)).sort(), remove: before.filter((id) => !now.includes(id)).sort() };
      if (!change.add.length && !change.remove.length) continue;
      const key = JSON.stringify(change);
      const same = changes.get(key);
      if (same) same.messageIds.push(row.id);
      else changes.set(key, { change, messageIds: [row.id] });
    }
    for (const { messageIds, change } of changes.values()) await store.labels!.changeLabels(messageIds, change);
  }
  /** The messages whose email is in the owner's mailbox. A form message has no thread. */
  const inMailbox = (messages: StoredMessage[]): StoredMessage[] => messages.filter((row) => row.threadRef !== null && row.sourceRef);

  async function createLabel(body: Record<string, unknown>): Promise<Response> {
    requireFeature('labels');
    const name = cleanLine(field(body, 'name', LIMITS.label, 'A label'), LIMITS.label);
    if (!name) throw new Refusal(422, 'Name the label first.');
    if (!(await emailConnected())) throw new Refusal(409, 'Email isn’t connected, so the label wasn’t added.');
    const existing = labelNamed(await store.labels!.listLabels(), name);
    if (existing) return reply({ label: existing });
    let label: MailLabel;
    try {
      label = labelNamed(await syncLabels(), name) ?? (await mailbox!.createLabel(name));
    } catch (error) {
      onError(error);
      throw new Refusal(502, 'The label wasn’t added. Please try again.');
    }
    await store.labels!.saveLabels([{ id: label.id, name: label.name }]);
    return reply({ label: { id: label.id, name: label.name } }, 201);
  }

  /**
   * Puts labels on a conversation, or takes them off. The mailbox changes first and the messenger follows, so a change that
   * failed there never shows here as done.
   */
  async function changeLabels(contact: ContactRef, body: Record<string, unknown>): Promise<Response> {
    const change = readLabelChange(body);
    const [problem] = await putLabels([await withTrash(contact)], change);
    if (problem) throw problem;
    return reply({ conversation: await summaryOf(contact, false) });
  }
  function readLabelChange(body: Record<string, unknown>): LabelChange {
    requireFeature('labels');
    const read = (name: 'add' | 'remove'): string[] => {
      const value = body[name] ?? [];
      if (!Array.isArray(value) || value.length > 100 || value.some((id) => typeof id !== 'string')) throw new Refusal(422, 'Send the labels to add and remove.');
      return [...new Set(value as string[])];
    };
    const [add, remove] = [read('add'), read('remove')];
    if (!add.length && !remove.length) throw new Refusal(422, 'Choose a label.');
    if (add.some((id) => remove.includes(id))) throw new Refusal(422, 'Add or remove a label, not both.');
    return { add, remove };
  }
  /** One person's messages, with what is still in the trash. */
  async function withTrash(contact: ContactRef): Promise<StoredMessage[]> {
    const messages = await existing(contact);
    return [...messages, ...(await inTrash(messages)).filter(inTime)];
  }
  /** Changes the labels on the messages of each person, with one request to the mailbox. Answers with what went wrong for each, or null. */
  async function putLabels(people: StoredMessage[][], { add, remove }: LabelChange): Promise<(Refusal | null)[]> {
    const checkLabels = async (): Promise<void> => {
      const known = await store.labels!.listLabels();
      if ([...add, ...remove].some((id) => !known.some((label) => label.id === id))) throw new Refusal(404, 'That label no longer exists.');
    };
    await checkLabels();
    const connected = !inMailbox(people.flat()).length || (await emailConnected());
    const problems = people.map((messages) => (connected || !inMailbox(messages).length ? null : new Refusal(409, 'Email isn’t connected, so the label wasn’t changed.')));
    const emails = inMailbox(people.filter((_, i) => !problems[i]).flat());
    let settled: StoredMessage[] = [];
    if (emails.length) {
      const refs = emails.map((row) => row.sourceRef!);
      try {
        await mailbox!.changeLabels(refs, { add, remove });
      } catch (error) {
        onError(error);
        const held = await showMailbox(emails, refs);
        await checkLabels();
        // It may have worked after all: then what the mailbox holds now is what was asked for.
        const asked = (labels: string[]): boolean => add.every((id) => labels.includes(id)) && !remove.some((id) => labels.includes(id));
        for (const [i, messages] of people.entries()) {
          const theirs = new Set(inMailbox(messages).map((row) => row.sourceRef));
          if (problems[i] || !theirs.size) continue;
          const now = held?.filter(({ sourceRef }) => theirs.has(sourceRef)) ?? [];
          if (!now.length || !now.every(({ labels }) => asked(labels))) problems[i] = new Refusal(502, 'The label wasn’t changed. Please try again.');
        }
        settled = emails;
      }
    }
    const every = people.filter((_, i) => !problems[i]).flat().filter((row) => !settled.includes(row));
    // When the owner undoes this in the mailbox and a sync ends, all before this line, the old label shows until that email changes again.
    if (every.length) await store.labels!.changeLabels(ids(every), { add, remove });
    return problems;
  }
  /** Part of a failed change may have worked. Shows what the mailbox holds now; null when that can't be read either, and the next sync does it. */
  async function showMailbox(emails: StoredMessage[], refs: string[]): Promise<{ sourceRef: string; labels: string[] }[] | null> {
    try {
      const known = await syncLabels();
      const held = await mailbox!.readLabels(refs);
      await takeLabels(emails, held, await labelsFor(held, known));
      return held;
    } catch (error) {
      onError(error);
      return null;
    }
  }

  async function syncMailbox(result: { received: number; sent: number }): Promise<void> {
    const labels = store.labels!;
    let known = await syncLabels();
    let since = await labels.readCursor();
    for (;;) {
      const { emails, sent, cursor, more, restarted } = await mailbox!.changes(since);
      known = await labelsFor(emails, known);
      if (restarted) await recheckLabels(known);
      const picked = labelNamed(known, settings.pickedLabel);
      const refs = emails.map((email) => email.sourceRef);
      const isStored = new Set((refs.length ? await labels.findBySource(refs) : []).map((row) => row.sourceRef));
      const shows = emails.filter((email) => isStored.has(email.sourceRef) || showsEmail(email, picked));
      // An email can show long after the owner answered it, for example once it is picked. Its thread knows.
      const answers = shows.length ? await mailbox!.answers([...new Set(shows.map((email) => email.threadRef))]) : [];
      const answered = new Map([...sent, ...answers].map((email) => [email.sourceRef, email]));
      // Oldest first, and what people wrote before what the owner answered, so each reply finds the message it answers.
      for (const email of byTime(shows)) {
        if (isStored.has(email.sourceRef)) continue;
        const { labels: _, place: __, category: ___, ...message } = email;
        const row = await take({ ...message, name: senderName(message.name, message.email) }, true);
        if (row) result.received++;
      }
      // Looked up again: another sync may have stored one of them, and stopped before its labels.
      if (refs.length) await takeLabels(await labels.findBySource(refs), emails, known);
      for (const email of byTime([...answered.values()])) if (await recordSentEmail(email)) result.sent++;
      // Last, so a sync that failed halfway does the same part again.
      const isFirst = await labels.saveCursor(cursor, since);
      // Another sync got further meanwhile, so what was read here may be old by now.
      if (!isFirst) await readAgain(restarted ? null : refs);
      if (!more) return;
      const next = isFirst ? cursor : await labels.readCursor();
      if (next === since) throw new Error(isFirst ? 'Messenger: `mailbox.changes` says there is more, but its cursor didn’t move.' : 'Messenger: `labels.saveCursor` saved nothing, and no other sync did.');
      since = next;
    }
  }
  /** Makes these emails, or all with null, hold the labels they have now, also when yet another sync gets in between. */
  async function readAgain(refs: string[] | null): Promise<void> {
    for (let tries = 0; tries < 5; tries++) {
      const at = await store.labels!.readCursor();
      const known = await syncLabels();
      if (refs) await matchLabels(await store.labels!.findBySource(refs), known);
      else await recheckLabels(known);
      if (await store.labels!.readCursor() === at) return;
    }
  }
  /** After a gap nobody can tell which labels changed, so every email in the list is looked up again. */
  async function recheckLabels(known: MailLabel[]): Promise<void> {
    const lists = await Promise.all([false, ...(features.trash ? [true] : [])].map((trashed) => store.listMessages({ trashed, limit: settings.scanLimit })));
    await matchLabels(inMailbox(lists.flat()), known);
  }
  async function matchLabels(emails: StoredMessage[], known: MailLabel[]): Promise<void> {
    if (!emails.length) return;
    const held = await mailbox!.readLabels(emails.map((row) => row.sourceRef!));
    await takeLabels(emails, held, await labelsFor(held, known));
  }

  const oneOf = <T extends string>(options: readonly T[], value: unknown, message: string): T => {
    if (!(options as readonly unknown[]).includes(value)) throw new Refusal(422, message);
    return value as T;
  };
  /** The parts of a template a request holds, checked. */
  function readTemplate(body: Record<string, unknown>): Partial<Omit<NewTemplate, 'updatedAt'>> {
    const change: Partial<Omit<NewTemplate, 'updatedAt'>> = {};
    if (body.name !== undefined) {
      change.name = cleanLine(field(body, 'name', LIMITS.templateName, 'A name'), LIMITS.templateName);
      if (!change.name) throw new Refusal(422, 'Add a name.');
    }
    if (body.subject !== undefined) change.subject = cleanLine(field(body, 'subject', LIMITS.subject, 'A subject'), LIMITS.subject);
    if (body.body !== undefined) {
      change.body = field(body, 'body', LIMITS.templateBody, 'A template');
      if (!change.body) throw new Refusal(422, 'Write the email first.');
    }
    if (body.format !== undefined) change.format = oneOf(TEMPLATE_FORMATS, body.format, 'Choose text, html or page.');
    if (body.status !== undefined) change.status = oneOf(TEMPLATE_STATUSES, body.status, 'Choose on, off or archived.');
    // A style sheet has its own braces, and is taken out anyway.
    const words = (change.body ?? '').replace(/<style[\s\S]*?<\/style\s*>/gi, '');
    if (hasBrokenDetail(change.subject ?? '') || hasBrokenDetail(words)) throw new Refusal(422, 'Write details like {{first_name}}, with no spaces.');
    return change;
  }

  /** A template filled in for a made-up person. */
  async function sampleEmail(body: Record<string, unknown>): Promise<{ email: BuiltEmail; edit: string }> {
    const { subject = '', format = 'text' } = readTemplate({ subject: body.subject, format: body.format });
    const style = await look();
    const known = await knownDetails(style, [...person('Sam Sample'), ['email', 'sam@example.com'], ['phone', '(555) 010-0123'], ['topic', 'Question'], ['message', 'Hello, I have a question.']]);
    const words = field(body, 'body', LIMITS.templateBody, 'A template');
    return { email: buildEmail({ subject, ownSubject: 'Re: Question', body: words, format }, style, { known }), edit: editableEmail({ body: words, format }, style, { known }) };
  }
  async function previewTemplate(body: Record<string, unknown>): Promise<TemplatePreview> {
    const { email: { plain: _, ...email }, edit } = await sampleEmail(body);
    return { ...email, edit };
  }
  /** Sends a template to the owner, and to nobody else: a request can't choose the address. */
  async function sendTest(body: Record<string, unknown>): Promise<Response> {
    if (!config.testTo || !outgoing) throw new Refusal(403, 'This feature is not turned on for this site.');
    const to = normalizeEmail(typeof config.testTo === 'function' ? await config.testTo() : config.testTo);
    if (!isEmail(to)) throw new Refusal(409, 'This site has no address for tests.');
    const { email } = await sampleEmail(body);
    if (!email.text) throw new Refusal(422, 'Write the email first.');
    if (!(await emailConnected())) throw new Refusal(409, 'Email isn’t connected, so nothing was sent.');
    try {
      await outgoing.send({ to, subject: `Test: ${email.subject}`, text: email.plain, html: email.html, threadRef: null });
    } catch (error) {
      onError(error);
      throw new Refusal(502, 'The email wasn’t sent. Please try again.');
    }
    return reply({ sent: true, to }, 201);
  }

  async function templateRoute(method: string, id: string | null, request: Request): Promise<Response> {
    requireFeature('templates');
    const templates = config.templates!;
    if (id === null && method === 'GET') {
      const list: TemplateList = { templates: await templates.listTemplates(), details: [...(await knownDetails(await look(), [...person(''), ['email', ''], ['phone', ''], ['topic', ''], ['message', '']])).keys()], canTest: Boolean(config.testTo && outgoing) };
      return reply(list);
    }
    if (id === null && method === 'POST') {
      const { name, subject = '', body, format = 'text' } = readTemplate(await readBody(request));
      if (!name) throw new Refusal(422, 'Add a name.');
      if (!body) throw new Refusal(422, 'Write the email first.');
      // Always off at first, so nothing new can be sent before the owner turns it on.
      return reply({ template: await templates.insertTemplate({ name, subject, body, format, status: 'off', updatedAt: now() }) }, 201);
    }
    if (id === 'preview' && method === 'POST') return reply(await previewTemplate(await readBody(request)));
    if (id === 'test' && method === 'POST') return sendTest(await readBody(request));
    if (id !== null && method === 'PATCH') {
      const template = await findTemplate(id);
      const change = { ...readTemplate(await readBody(request)), updatedAt: now() };
      await templates.updateTemplate(id, change);
      return reply({ template: { ...template, ...change } });
    }
    if (id !== null && method === 'DELETE') {
      await findTemplate(id);
      await templates.deleteTemplate(id);
      return reply({ ok: true });
    }
    throw new Refusal(405, 'That isn’t something the messenger can do.');
  }

  /** Gives a whole conversation one status, with what is in the trash. Answers with the messages that had another one. */
  async function setStatusOf(contact: ContactRef, status: Status): Promise<Partial<Record<Status, string[]>>> {
    const messages = await existing(contact);
    const others = await inTrash(messages);
    const from: Partial<Record<Status, string[]>> = {};
    const moving = [...messages, ...others].filter((row) => row.status !== status);
    for (const row of moving) (from[row.status] ??= []).push(row.id);
    if (moving.length) await store.setStatus(ids(moving), status);
    await noteStatus(messages, messages.map((row) => ({ ...row, status })), 'set by you');
    return from;
  }
  /** Brings a conversation back out of the trash. With a time, only what went there at that moment. */
  async function restore(contact: ContactRef, when: string | null): Promise<void> {
    const messages = (await existing(contact, true)).filter((row) => when === null || row.deletedAt === when);
    if (!messages.length) throw new Refusal(404, 'That isn’t in the trash any more.');
    await bringHistory(messages, await messagesOf(contact, true));
    await store.setDeleted(ids(messages), null);
  }

  /** Does something for each conversation, a few at a time. One that fails never stops the others. */
  async function forEach<T extends { key: string }, R>(rows: T[], work: (row: T, contact: ContactRef) => Promise<R>): Promise<{ done: { row: T; result: R }[]; failed: BatchResult['failed'] }> {
    const done: { row: T; result: R }[] = [];
    const failed: BatchResult['failed'] = [];
    for (let i = 0; i < rows.length; i += BATCH_STEP) {
      await Promise.all(rows.slice(i, i + BATCH_STEP).map(async (row) => {
        try {
          const contact = parseKey(row.key);
          if (!contact) throw notFound();
          done.push({ row, result: await work(row, contact) });
        } catch (error) {
          failed.push({ key: row.key, error: problemOf(error) });
        }
      }));
    }
    return { done, failed };
  }
  function problemOf(error: unknown): string {
    if (error instanceof Refusal) return error.message;
    onError(error);
    return UNKNOWN_PROBLEM;
  }
  /** Changes labels on some messages of several people. What went wrong for everyone goes to each of them. */
  async function labelEach(people: { key: string; messages: StoredMessage[] }[], change: LabelChange): Promise<Map<string, string>> {
    let problems: (Refusal | null)[];
    try {
      problems = await putLabels(people.map(({ messages }) => messages), change);
    } catch (error) {
      const text = problemOf(error);
      return new Map(people.map(({ key }) => [key, text]));
    }
    return new Map(people.flatMap(({ key }, i): [string, string][] => (problems[i] ? [[key, problems[i].message]] : [])));
  }

  /** One change for several conversations. */
  async function changeBatch(body: Record<string, unknown>): Promise<BatchResult> {
    requireFeature('batch');
    const { keys } = body;
    if (!Array.isArray(keys) || !keys.length || keys.some((key) => typeof key !== 'string')) throw new Refusal(422, 'Choose at least one conversation.');
    const rows = [...new Set(keys as string[])].map((key) => ({ key }));
    if (rows.length > LIMITS.batch) throw new Refusal(422, `Change up to ${LIMITS.batch} conversations at once.`);
    if ([body.status, body.trash, body.labels].filter((value) => value !== undefined).length !== 1) throw new Refusal(422, 'Send one change at a time.');
    if (body.status !== undefined) {
      const { status } = body;
      if (!isStatus(status)) throw new Refusal(422, 'Choose a valid status.');
      if (status === 'spam') requireFeature('spam');
      const { done, failed } = await forEach(rows, (_, contact) => setStatusOf(contact, status));
      return { done: done.map(({ row }) => row.key), failed, undo: done.filter(({ result }) => Object.keys(result).length).map(({ row, result }) => ({ key: row.key, status: { to: status, from: result } })) };
    }
    if (body.trash !== undefined) {
      requireFeature('trash');
      if (body.trash !== true) throw new Refusal(422, 'Send one change at a time.');
      const at = now();
      const { done, failed } = await forEach(rows, async (_, contact) => store.setDeleted(ids(await existing(contact)), at));
      return { done: done.map(({ row }) => row.key), failed, undo: done.map(({ row }) => ({ key: row.key, at })) };
    }
    if (typeof body.labels !== 'object' || body.labels === null) throw new Refusal(422, 'Send the labels to add and remove.');
    const change = readLabelChange(body.labels as Record<string, unknown>);
    const { done: found, failed } = await forEach(rows, (_, contact) => withTrash(contact));
    const people = found.map(({ row, result }) => ({ key: row.key, messages: result }));
    const problems = people.length ? await labelEach(people, change) : new Map<string, string>();
    const done = people.filter(({ key }) => !problems.has(key));
    const undo = done.flatMap(({ key, messages }): BatchUndo[] => {
      const labels = new Map<string, { ids: string[]; add: string[]; remove: string[] }>();
      for (const { id, labels: had = [] } of messages) {
        const got = { add: change.add.filter((label) => !had.includes(label)), remove: change.remove.filter((label) => had.includes(label)) };
        if (!got.add.length && !got.remove.length) continue;
        const same = JSON.stringify(got);
        if (!labels.has(same)) labels.set(same, { ids: [], ...got });
        labels.get(same)!.ids.push(id);
      }
      return labels.size ? [{ key, labels: [...labels.values()] }] : [];
    });
    return { done: done.map(({ key }) => key), failed: [...failed, ...[...problems].map(([key, error]) => ({ key, error }))], undo };
  }

  /** The conversations an undo names, checked: the screens send back what they got, but a request can hold anything. */
  function readUndo(value: unknown): BatchUndo[] {
    const isRecord = (one: unknown): one is Record<string, unknown> => typeof one === 'object' && one !== null && !Array.isArray(one);
    const isList = (one: unknown): one is string[] => Array.isArray(one) && one.every((item) => typeof item === 'string');
    const isUndo = (one: unknown): boolean => {
      if (!isRecord(one) || typeof one.key !== 'string') return false;
      const { at, status, labels } = one;
      if ([at, status, labels].filter((part) => part !== undefined).length !== 1) return false;
      if (at !== undefined) return typeof at === 'string';
      if (status !== undefined) return isRecord(status) && isStatus(status.to) && isRecord(status.from) && Object.entries(status.from).every(([from, list]) => isStatus(from) && isList(list));
      return Array.isArray(labels) && labels.every((part) => isRecord(part) && isList(part.ids) && isList(part.add) && isList(part.remove));
    };
    if (!Array.isArray(value) || !value.length || value.length > LIMITS.batch || !value.every(isUndo)) throw new Refusal(422, 'That can’t be undone.');
    return value as BatchUndo[];
  }
  /** Brings conversations back to how they were before a batch. What changed since then stays. */
  async function undoBatch(body: Record<string, unknown>): Promise<BatchResult> {
    requireFeature('batch');
    const rows = readUndo(body.undo);
    if (rows.some((row) => row.at !== undefined)) requireFeature('trash');
    if (rows.some((row) => row.labels)) requireFeature('labels');
    /** The labels to put back, with the messages of each person they go on. */
    const changes = new Map<string, { change: LabelChange; people: { key: string; messages: StoredMessage[] }[] }>();
    const { done, failed } = await forEach(rows, async ({ key, at, status, labels }, contact) => {
      if (at !== undefined) return restore(contact, at);
      const active = await messagesOf(contact, false);
      const every = [...active, ...(features.trash ? await messagesOf(contact, true) : [])].filter(inTime);
      if (!every.length) throw notFound();
      if (status) {
        const back = new Map<string, Status>();
        for (const [from, list] of Object.entries(status.from) as [Status, string[]][]) {
          const theirs = every.filter((row) => row.status === status.to && list.includes(row.id));
          if (theirs.length) await store.setStatus(ids(theirs), from);
          for (const row of theirs) back.set(row.id, from);
        }
        if (!back.size) throw new Refusal(409, 'It has changed since then.');
        await noteStatus(active, active.map((row) => ({ ...row, status: back.get(row.id) ?? row.status })), 'undone');
      }
      for (const { ids: list, add, remove } of labels ?? []) {
        const messages = every.filter((row) => list.includes(row.id));
        if (!messages.length) continue;
        const change = { add: remove, remove: add };
        const same = JSON.stringify(change);
        if (!changes.has(same)) changes.set(same, { change, people: [] });
        changes.get(same)!.people.push({ key, messages });
      }
    });
    const problems = new Map<string, string>();
    for (const { change, people } of changes.values()) for (const [key, error] of await labelEach(people, change)) problems.set(key, error);
    return { done: done.map(({ row }) => row.key).filter((key) => !problems.has(key)), failed: [...failed, ...[...problems].map(([key, error]) => ({ key, error }))], undo: [] };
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
        await setStatusOf(contact, status);
        return reply({ status });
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
          await store.setNextAction(ids([...messages, ...(await inTrash(messages))]), text);
          await store.insertEvent({ messageId: latestOf(messages).id, at, kind: 'next-action', text: text || '(cleared)' });
        }
        return reply({ nextAction: text });
      }
      case 'PATCH labels':
        return changeLabels(contact, await readBody(request));
      case 'POST replies': {
        const { body, files } = await readReply(request);
        return sendReply(contact, body, files);
      }
      case 'POST drafts': {
        const { body, files } = await readReply(request);
        return saveDraft(contact, body, files);
      }
      case 'POST preview':
        return reply(await previewReply(contact, await readBody(request)));
      case 'POST trash':
        requireFeature('trash');
        await store.setDeleted(ids(await existing(contact)), at);
        return reply({ ok: true, at });
      case 'POST restore': {
        requireFeature('trash');
        // With the time from `trash`, only what that click moved: Undo.
        await restore(contact, params.get('at'));
        return reply({ ok: true });
      }
      case 'DELETE ':
        requireFeature('trash');
        if (params.get('trash') !== '1') throw new Refusal(409, 'Move this conversation to the trash first.');
        await store.deleteMessages(ids(await existing(contact, true)));
        return reply({ ok: true });
      default:
        throw new Refusal(405, 'That isn’t something the messenger can do.');
    }
  }

  /** The conversation as the list shows it, or null when nothing is left of it there. */
  async function summaryOf(contact: ContactRef, trashed: boolean): Promise<Conversation | null> {
    const messages = (await messagesOf(contact, trashed)).filter(inTime);
    return messages.length ? summarize(messages, oldestFirst(await store.listReplies(ids(messages))).pop()?.at ?? null) : null;
  }

  /** One line of history when a message that goes or comes back changes where the conversation stands. */
  async function noteStatus(before: StoredMessage[], after: StoredMessage[], why: StatusReason): Promise<void> {
    if (!before.length || !after.length) return;
    const [from, to] = [before, after].map((rows) => conversationStatus(oldestFirst(rows).map((row) => row.status))) as [Status, Status];
    if (from === to) return;
    // The message has moved by now, so a missing history line is no reason to say it hasn't.
    try {
      await store.insertEvent({ messageId: latestOf(after).id, at: now(), kind: 'status', text: statusChange(from, to, why) });
    } catch (error) {
      onError(error);
    }
  }

  /**
   * Gives messages that leave the trash the history they left behind. It moved to a message that was there when they were deleted,
   * and on again when that one was deleted later. An older or newer conversation in the trash keeps its own.
   */
  async function bringHistory(restored: StoredMessage[], trashed: StoredMessage[]): Promise<void> {
    const holders = [...restored];
    const others = trashed.filter((row) => !restored.some((one) => one.id === row.id)).sort((a, b) => (a.deletedAt! < b.deletedAt! ? -1 : a.deletedAt! > b.deletedAt! ? 1 : 0));
    for (const row of others) {
      if (holders.some((one) => row.deletedAt === one.deletedAt || (row.deletedAt! > one.deletedAt! && row.at <= one.deletedAt!))) holders.push(row);
    }
    const from = holders.slice(restored.length);
    if (from.length) await store.moveHistory(ids(from), latestOf(restored).id);
  }

  /** Moves one message to the trash, or back. The replies and history stay with what is outside the trash. */
  async function moveMessage(contact: ContactRef, id: string, action: string): Promise<Response> {
    if (action !== 'trash' && action !== 'restore') throw new Refusal(405, 'That isn’t something the messenger can do.');
    requireFeature('trash');
    const messages = await existing(contact, action === 'restore');
    const message = messages.find((row) => row.id === id && !isStarted(row));
    if (!message) throw new Refusal(404, 'That message isn’t here any more.');
    const others = messages.filter((row) => row !== message);
    if (action === 'trash') {
      const at = now();
      if (others.length) {
        const { nextAction } = summarize(messages);
        if (nextAction !== summarize(others).nextAction) await store.setNextAction(ids(others), nextAction);
        await store.moveHistory([id], latestOf(others).id);
      }
      await store.setDeleted([id], at);
      await noteStatus(messages, others, 'message deleted');
      return reply({ at, conversation: await summaryOf(contact, false) });
    }
    await bringHistory([message], await messagesOf(contact, true));
    const active = await messagesOf(contact, false);
    await store.setDeleted([id], null);
    await noteStatus(active, [...active, message], 'message restored');
    return reply({ conversation: await summaryOf(contact, false), trashed: await summaryOf(contact, true) });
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
    if (path === '/batch' && method === 'POST') return reply(await changeBatch(await readBody(request)));
    if (path === '/batch/undo' && method === 'POST') return reply(await undoBatch(await readBody(request, MAX_UNDO)));
    if (path === '/emails' && method === 'POST') return sendNew(await readBody(request));
    if (path === '/emails/preview' && method === 'POST') return reply(await previewNew(await readBody(request)));
    if (path === '/labels' && method === 'POST') return createLabel(await readBody(request));
    const template = /^\/templates(?:\/([^/]+))?$/.exec(path);
    if (template) return templateRoute(method, template[1] === undefined ? null : safeDecode(template[1]), request);
    const one = /^\/conversations\/([^/]+)\/messages\/([^/]+)\/([a-z-]+)$/.exec(path);
    const from = one && parseKey(safeDecode(one[1]!));
    if (one && from && method === 'POST') return moveMessage(from, safeDecode(one[2]!), one[3]!);
    const inside = /^\/conversations\/([^/]+)\/messages\/([^/]+)\/files\/([^/]+)$/.exec(path);
    const sender = inside && parseKey(safeDecode(inside[1]!));
    if (inside && sender && method === 'GET') return openFile(sender, safeDecode(inside[2]!), safeDecode(inside[3]!), url.searchParams.get('trash') === '1');
    const match = /^\/conversations\/([^/]+)(?:\/([a-z-]+))?$/.exec(path);
    const contact = match && parseKey(safeDecode(match[1]!));
    if (!match || !contact) throw new Refusal(404, 'Not found.');
    if (method === 'GET' && !match[2]) return reply(await detail(contact, url.searchParams.get('trash') === '1'));
    return change(contact, match[2] ?? '', method, request, url.searchParams);
  }

  const receive = (input: IncomingMessage): Promise<StoredMessage | null> => take(input);
  /** With `late`, a message arrives as Replied when a stored answer in its own thread is newer. Only saying "got it" is no answer. */
  async function take(input: IncomingMessage, late = false): Promise<StoredMessage | null> {
    // Such a message would never show.
    if (input.channel === STARTED) throw new Error(`Messenger: \`${STARTED}\` can’t be a channel.`);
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
      if (late && input.at && input.threadRef && status === 'new' && earlier.length) {
        const replies = await store.listReplies(ids(earlier));
        if (replies.some((row) => row.kind === 'reply' && row.threadRef === input.threadRef && Date.parse(row.at) >= Date.parse(input.at!))) status = 'replied';
      }
    }
    const given = (input.files ?? []).filter(({ id }) => typeof id === 'string' && id);
    const files = cleanFiles(given).map((file, i): ReceivedFile => ({ id: given[i]!.id, ...file }));
    const row = await store.insertMessage({
      at: input.at ? new Date(input.at).toISOString() : now(),
      name: cleanLine(input.name, LIMITS.name) || email || phone || 'Unknown',
      email, phone, topic: cleanLine(input.topic ?? '', LIMITS.topic), text, channel: input.channel, status,
      sourceRef: input.sourceRef ?? null, threadRef: input.threadRef ?? null, ...(files.length && { files }),
    });
    if (row) checkFilesKept(files, row.files);
    return row;
  }

  async function recordSentEmail(sent: SentEmail): Promise<boolean> {
    const to = normalizeEmail(sent.to);
    const messages = to ? await messagesOf({ by: 'email', value: to }, false) : [];
    if (!messages.length) return false;
    const files = cleanFiles(sent.files);
    const { saved } = await saveReply(messages, {
      at: new Date(sent.at).toISOString(), kind: sent.kind ?? 'reply', to, subject: cleanLine(sent.subject, LIMITS.subject),
      text: cleanText(sent.text).slice(0, LIMITS.reply), sourceRef: sent.sourceRef, threadRef: sent.threadRef ?? null, ...(files.length && { files }),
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
        return reply({ error: UNKNOWN_PROBLEM }, 500);
      }
    },
    receive,
    recordSentEmail,
    autoReply,
    async sync() {
      const result = { received: 0, sent: 0 };
      if (incoming) {
        const mail = await incoming.fetch();
        // Oldest first, and what people wrote before what the owner answered, so each reply finds the message it answers.
        for (const message of byTime(mail.received)) if (await receive(message)) result.received++;
        for (const email of byTime(mail.sent)) if (await recordSentEmail(email)) result.sent++;
      }
      if (mailbox) await syncMailbox(result);
      return result;
    },
    async purgeTrash() {
      return features.trash ? deleteTrash(daysAgo(settings.trashDays)) : 0;
    },
  };
}
