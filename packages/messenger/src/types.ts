/**
 * The messenger's contracts. Each site implements these against its own tables, email service and
 * sign-in; the package never imports a database, Gmail or Resend.
 *
 * Every time (`at`, `deletedAt`) is ISO 8601 in UTC with milliseconds, as `Date.toISOString()` writes it,
 * so times compare as strings. An adapter converts whatever its tables hold.
 */
import type { FileRules, FileType } from './files.js';

/** Where a conversation stands. */
export const STATUSES = ['new', 'needs-reply', 'replied', 'closed', 'spam'] as const;
export type Status = (typeof STATUSES)[number];

/** `reply` is a real answer. `ack` and `auto-ack` only say "got it", so an answer is still owed. */
export const REPLY_KINDS = ['reply', 'ack', 'auto-ack'] as const;
export type ReplyKind = (typeof REPLY_KINDS)[number];

export type EventKind = 'note' | 'status' | 'next-action' | 'draft';

/** A file's name and size in bytes. The messenger never keeps what is in it. */
export interface FileInfo {
  name: string;
  size: number;
}
/** A file that came with an email. */
export interface ReceivedFile extends FileInfo {
  /**
   * Finds the file in its email again, also months later. Gmail's `attachmentId` changes each time it is asked for, so use the
   * `partId` there.
   */
  id: string;
}
/** A file to send. The server has checked its name, size, type and contents. */
export interface OutgoingFile {
  name: string;
  /** For example `application/pdf`. */
  type: string;
  bytes: Uint8Array;
}

/** One message someone sent to the site. */
export interface StoredMessage {
  id: string;
  at: string;
  name: string;
  email: string | null;
  phone: string | null;
  /** Subject or form topic; empty when there is none. */
  topic: string;
  text: string;
  /** Where it arrived, in the site's own words, for example `form` or `email`. */
  channel: string;
  status: Status;
  /** What the owner plans to do next; empty when nothing is set. */
  nextAction: string;
  deletedAt: string | null;
  /** The email thread it belongs to, when the site's email service has one. */
  threadRef: string | null;
  /** The `sourceRef` it was stored with. Only needed with `MessengerStore.labels` or `features.attachments`. */
  sourceRef?: string | null;
  /** The ids of its labels. Only needed with `MessengerStore.labels`. */
  labels?: string[];
  /** The files that came with it: only their details. Only needed when `features.attachments` is on. */
  files?: ReceivedFile[];
}

/** A message about to be stored. `sourceRef` identifies it at its source, so it is never stored twice. */
export type NewMessage = Omit<StoredMessage, 'id' | 'deletedAt' | 'nextAction' | 'labels' | 'sourceRef'> & { sourceRef: string | null };

/** One email the owner sent. It belongs to the message that was the latest at the time. */
export interface StoredReply {
  id: string;
  messageId: string;
  at: string;
  kind: ReplyKind;
  to: string;
  subject: string;
  text: string;
  threadRef: string | null;
  /** The files that went with it: only their details. Only needed when `features.attachments` is on. */
  files?: FileInfo[];
}
export type NewReply = Omit<StoredReply, 'id'> & { sourceRef: string | null };

/** A private note, or a line of history. The text of a `draft` is the link that opens it, or empty when there is none. */
export interface StoredEvent {
  id: string;
  messageId: string;
  at: string;
  kind: EventKind;
  text: string;
}
export type NewEvent = Omit<StoredEvent, 'id'>;

/** Who a conversation is with: an email address, else a phone number, else one message. */
export type ContactRef = { by: 'email'; value: string } | { by: 'phone'; value: string } | { by: 'message'; value: string };

/**
 * A site's storage. The package works out grouping, statuses and search, so an adapter only reads and writes rows.
 * Methods that take `ids` may get hundreds: split them if the database limits bound values (D1 allows 100).
 */
export interface MessengerStore {
  /** Newest first, at most `limit`. `trashed` picks the trash or everything else, never both. */
  listMessages(options: { trashed: boolean; limit: number; deletedBefore?: string }): Promise<StoredMessage[]>;
  /**
   * Every message for one contact. `email` is lower case and `phone` is digits only. Returning extra rows is safe,
   * because the package checks each one again; missing one is not.
   */
  findMessages(contact: ContactRef, options: { trashed: boolean }): Promise<StoredMessage[]>;
  /** The time of the latest reply for each message that has one. */
  latestReplies(options: { trashed: boolean }): Promise<{ messageId: string; at: string }[]>;
  listReplies(messageIds: string[]): Promise<StoredReply[]>;
  listEvents(messageIds: string[]): Promise<StoredEvent[]>;
  /** Returns null, and stores nothing, when `sourceRef` is already stored. */
  insertMessage(message: NewMessage): Promise<StoredMessage | null>;
  /** Returns null, and stores nothing, when `sourceRef` is already stored. */
  insertReply(reply: NewReply): Promise<StoredReply | null>;
  insertEvent(event: NewEvent): Promise<StoredEvent>;
  setStatus(ids: string[], status: Status): Promise<void>;
  setNextAction(ids: string[], text: string): Promise<void>;
  /** Moves messages to the trash (a time) or back out of it (null). */
  setDeleted(ids: string[], at: string | null): Promise<void>;
  /** Gives the replies and events of some messages to another one, so they stay when those messages go. */
  moveHistory(fromIds: string[], toId: string): Promise<void>;
  /**
   * Deletes messages for good, with their replies and events. Keep each `sourceRef`: a mailbox still holds the email, and the
   * next sync must not store it again.
   */
  deleteMessages(ids: string[]): Promise<void>;
  /** Needed when the site has a `mailbox`. */
  labels?: LabelStore;
  /** Needed when `features.newEmails` is on. The store must then also keep a message's `channel` exactly as it was given. */
  newEmails?: NewEmailStore;
}

/** Counts new emails, so a stolen sign-in can't send without end. */
export interface NewEmailStore {
  /**
   * Counts one more at `at`, only while fewer than `limit` were counted after `since`, in one statement, and resolves to whether
   * it did. That is how two at the same moment can't both be the last one. Deleting a conversation must not lower the count.
   * Anything counted before `since` may be removed.
   */
  claim(at: string, since: string, limit: number): Promise<boolean>;
}

/** One of the owner's own labels. Outlook calls them categories. The mailbox gives the id, and it stays when the name changes. */
export interface MailLabel {
  id: string;
  name: string;
}

/**
 * What the site remembers about the labels, so the list never waits for the mailbox. The mailbox stays the home of every label.
 * With it, `listMessages` and `findMessages` also return each message's `sourceRef` and `labels`. Any list here may hold hundreds:
 * split it if the database limits bound values.
 */
export interface LabelStore {
  listLabels(): Promise<MailLabel[]>;
  /** Adds each label, or changes the name of the one with that id. */
  saveLabels(labels: MailLabel[]): Promise<void>;
  /** Also takes them off every message, in the trash too. */
  deleteLabels(ids: string[]): Promise<void>;
  /** The messages stored with these `sourceRef`s, in the trash too. */
  findBySource(sourceRefs: string[]): Promise<StoredMessage[]>;
  /** Puts labels on these messages and takes others off. Any other label stays, also one that something else just added. */
  changeLabels(messageIds: string[], change: LabelChange): Promise<void>;
  /** Where the last sync stopped, or null before the first. */
  readCursor(): Promise<string | null>;
  /**
   * Saves only while the stored one is still `since`, in one statement, and resolves to whether it did. That is how two syncs at
   * the same moment notice each other.
   */
  saveCursor(cursor: string, since: string | null): Promise<boolean>;
}

/** `text` is typed words, `html` is the owner's own code inside the company look, and `page` is a whole email of their own. */
export const TEMPLATE_FORMATS = ['text', 'html', 'page'] as const;
export type TemplateFormat = (typeof TEMPLATE_FORMATS)[number];
/** Only a template that is on can be sent. */
export const TEMPLATE_STATUSES = ['off', 'on', 'archived'] as const;
export type TemplateStatus = (typeof TEMPLATE_STATUSES)[number];

/**
 * A saved email. `{{first_name}}` is filled in when it is sent; a detail nobody knows is asked for first, and one written
 * `{{note?}}` may stay empty.
 */
export interface StoredTemplate {
  id: string;
  name: string;
  /** Empty keeps the conversation's own subject. */
  subject: string;
  /** As the owner wrote it. HTML in it is unsafe until the server has cleaned it, which it does on every preview and send. */
  body: string;
  format: TemplateFormat;
  status: TemplateStatus;
  updatedAt: string;
}
export type NewTemplate = Omit<StoredTemplate, 'id'>;

/** A site's saved templates. Each site has its own store, so a change on one site can't reach another. */
export interface TemplateStore {
  listTemplates(): Promise<StoredTemplate[]>;
  insertTemplate(template: NewTemplate): Promise<StoredTemplate>;
  updateTemplate(id: string, change: Partial<NewTemplate>): Promise<void>;
  deleteTemplate(id: string): Promise<void>;
}

/** A short "got it", sent in one step. It never marks a conversation Replied. */
export interface QuickReply {
  id: string;
  label: string;
  /** May hold details, for example `Hi {{first_name}},`. */
  text: string;
}

/** How a site's emails look. Colors are `#rrggbb`; one that isn't is ignored. */
export interface CompanyLook {
  /** The business name, shown in the band at the top. */
  name: string;
  /** A small mark shown beside the name. `src` is an `https:` address, or `cid:` for an image the site attaches itself. */
  logo?: { src: string; width?: number; height?: number } | null;
  colors?: {
    /** Behind the name and logo. Its text turns black or white, whichever reads better. */
    band?: string;
    /** Links, and the line above the contact details. */
    accent?: string;
    /** Behind the email. */
    page?: string;
  };
  /** A CSS font list, for example `Georgia, serif`. */
  font?: string;
  /** Contact details under every email. Leave out what shouldn't show. */
  contact?: { name?: string; title?: string; phone?: string; email?: string; website?: string; address?: string };
  /** Language of the emails, for example `en`. */
  lang?: string;
  /** The site's own HTML instead of the built-in layout. `{{message}}` marks where the words go. */
  design?: string;
}

/** An email ready to send. `html` is already escaped and cleaned. */
export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Thread to answer in, when there is one. */
  threadRef: string | null;
  /** Files to send with it. Left out when there are none, and always without `sendsFiles`. */
  files?: OutgoingFile[];
}

/** A site's way to send email. */
export interface OutgoingMail {
  /** Throw when it was not sent. */
  send(email: OutgoingEmail): Promise<{ sourceRef?: string | null; threadRef?: string | null } | void>;
  /**
   * Saves the email as a draft in the owner's own mailbox, in its thread, and sends nothing. `url` is an `https:` link that
   * opens it. Throw when it was not saved. Leave it out when the mailbox can't save drafts, and the screens don't offer it.
   */
  saveDraft?(email: OutgoingEmail): Promise<{ url: string }>;
  /** Set it to true once `send`, and `saveDraft` when there is one, put `files` in the email. Until then the screens offer no files. */
  sendsFiles?: boolean;
}

/** A message arriving from a form or a mailbox. */
export interface IncomingMessage {
  name: string;
  email?: string | null;
  phone?: string | null;
  topic?: string;
  text: string;
  channel: string;
  at?: string;
  sourceRef?: string | null;
  threadRef?: string | null;
  /** The files that came with it. Leave out pictures that are part of the email's own text, such as a logo. */
  files?: ReceivedFile[];
}

/** An email the owner sent outside the messenger, found in the mailbox. */
export interface SentEmail {
  to: string;
  subject: string;
  text: string;
  at: string;
  kind?: ReplyKind;
  sourceRef: string;
  threadRef?: string | null;
  files?: FileInfo[];
}

/** Where the files of received email are read. */
export interface FileSource {
  /**
   * What is in one file, read from the mailbox now. `sourceRef` is the email's, `fileId` the `id` it was reported with. Resolves to
   * null when the email or the file is no longer there. Throw when the mailbox didn't answer. Leave it out when the site can't
   * read files; the screens then only say which there were.
   */
  readFile?(sourceRef: string, fileId: string): Promise<Uint8Array | null>;
}

/** A site's mailbox, read on a schedule by `messenger.sync()`. Leave drafts out of `sent`: one counts once the owner sends it. */
export interface IncomingMail extends FileSource {
  fetch(): Promise<{ received: IncomingMessage[]; sent: SentEmail[] }>;
}

/** Gmail's tabs for email that isn't personal. */
export type MailCategory = 'promotions' | 'social' | 'updates';

/** One email someone sent the owner, as their mailbox has it now. */
export interface MailboxEmail {
  /** Identifies the email in the mailbox. One that `incoming` stored before must keep the same `sourceRef`. */
  sourceRef: string;
  threadRef: string;
  at: string;
  /** What the sender calls themselves. */
  name: string;
  /** The address it really came from. */
  email: string;
  topic: string;
  /** The words only, never HTML. */
  text: string;
  channel: string;
  /** The ids of the owner's own labels on it. Leave out the mailbox's own ones, such as Inbox or Unread. */
  labels: string[];
  /** `gone` is the mailbox's own spam or trash. The messenger never takes that in. */
  place: 'inbox' | 'archive' | 'gone';
  /** Report email in these tabs too: the messenger leaves out what shouldn't show. */
  category?: MailCategory | null;
  /** The files that came with it. Leave out pictures that are part of the email's own text, such as a logo. */
  files?: ReceivedFile[];
}

export interface MailboxChanges {
  emails: MailboxEmail[];
  /** Email the owner sent after `since`. Leave drafts out. */
  sent: SentEmail[];
  /** Where to go on from. Take it before reading the emails, so a change made meanwhile is reported next time. */
  cursor: string;
  /** True when there is more to read now, from `cursor`. */
  more?: boolean;
  /** True when the mailbox no longer knew what changed after `since`, so this starts from the beginning. */
  restarted?: boolean;
}

/** Labels to put on and take off. Any other label stays as it is. */
export interface LabelChange {
  add: string[];
  remove: string[];
}

/**
 * The owner's whole inbox, with labels that go both ways. The mailbox keeps every email and label; the messenger only holds what
 * it needs to list and match them. It never deletes, archives or marks anything in the mailbox. Throw when something didn't work.
 */
export interface Mailbox extends FileSource {
  /** The owner's own labels. */
  listLabels(): Promise<MailLabel[]>;
  createLabel(name: string): Promise<MailLabel>;
  /** Changes these emails and nothing else about them. Skips one that is no longer in the mailbox. May get hundreds. */
  changeLabels(sourceRefs: string[], change: LabelChange): Promise<void>;
  /** The labels these emails have now. Leaves out one that is no longer in the mailbox. May get hundreds. */
  readLabels(sourceRefs: string[]): Promise<{ sourceRef: string; labels: string[] }[]>;
  /** Email the owner sent in these threads, whenever that was. Leave drafts out. Skips a thread that is gone. May get hundreds. */
  answers(threadRefs: string[]): Promise<SentEmail[]>;
  /**
   * Every email that arrived, or whose labels, category or place in the inbox changed, after `since`. Also what the messenger
   * changed itself. With null it starts from the beginning: the adapter chooses how far back that is. Oldest first across the
   * pages, sent email included: an answer on an earlier page than the message it answers would be lost.
   */
  changes(since: string | null): Promise<MailboxChanges>;
}

/** The site's answer to "may this request use the messenger?" */
export type SignInResult = 'allowed' | 'signed-out' | 'forbidden';
export type SignInCheck = (request: Request) => SignInResult | Promise<SignInResult>;

/** Optional features. Each is off until the site turns it on. */
export interface Features {
  replies: boolean;
  notes: boolean;
  nextActions: boolean;
  /** Trash, restore and delete. */
  trash: boolean;
  spam: boolean;
  /** Saved emails, and the screen to write them. */
  templates: boolean;
  /** Short acknowledgments. */
  quickReplies: boolean;
  /** `messenger.autoReply()`. */
  autoReplies: boolean;
  /** The labels of the owner's mailbox, on every message. */
  labels: boolean;
  /** Changing several conversations at once, and keyboard shortcuts. */
  batch: boolean;
  /** Writing first to someone, at any address. */
  newEmails: boolean;
  /**
   * Files that came with an email, and files sent with a reply. They are not scanned for viruses, and email is not a safe way to
   * send tax or identity papers: a secure client portal is.
   */
  attachments: boolean;
}

export interface MessengerConfig {
  store: MessengerStore;
  /** Runs before anything else on every request. Without one, every request is refused. */
  signIn: SignInCheck;
  features?: Partial<Features>;
  /** Needed when `features.replies` or `features.newEmails` is on. */
  outgoing?: OutgoingMail;
  incoming?: IncomingMail;
  /** The owner's whole inbox, read by `messenger.sync()`. Needed when `features.labels` is on. The store then needs `labels`. */
  mailbox?: Mailbox;
  /**
   * Whether the site's email account is connected right now. While it isn't, the screens say so and replies are refused.
   * Leave it out when the connection can't be lost.
   */
  emailConnected?: () => boolean | Promise<boolean>;
  /** The site's look for every email it sends. Needed when `features.templates` is on; without it, replies are plain. */
  look?: CompanyLook | (() => CompanyLook | Promise<CompanyLook>);
  /** Needed when `features.templates` is on. */
  templates?: TemplateStore;
  /** More details templates can use, for example `{ hours: 'Mon to Fri, 9 to 5' }`. */
  details?: () => Record<string, string> | Promise<Record<string, string>>;
  /** The owner's own address. With it, the owner can send a template to themselves as a test. */
  testTo?: string | (() => string | Promise<string>);
  /** Replaces the built-in quick replies. */
  quickReplies?: QuickReply[];
  /** Whether the owner has automatic replies switched on right now. Needed when `features.autoReplies` is on. */
  autoRepliesOn?: () => boolean | Promise<boolean>;
  settings?: Partial<Settings>;
  /** Gets the real error behind a "Something went wrong" answer. Defaults to `console.error`. */
  onError?: (error: unknown) => void;
}

export interface Settings {
  /** Where the site mounts the API. */
  basePath: string;
  /** Conversations per page. */
  pageSize: number;
  /** Most messages read to build the list. The answer says `truncated: true` when there were more. */
  scanLimit: number;
  /** Days a trashed message can be restored. `purgeTrash()` deletes it after that. */
  trashDays: number;
  /** Other origins allowed to make changes, for example a local dev server. The API's own origin always is. */
  trustedOrigins: string[];
  /**
   * The name of a label the owner uses to pick email for the messenger. Email with it shows in any category, and only email with
   * it can get an automatic reply. Empty when there is none.
   */
  pickedLabel: string;
  /** Most new emails in an hour. One that couldn't be sent counts too. Replies aren't counted. */
  newEmailsPerHour: number;
  /** Most bytes for all files of one reply together, and for one file to open here. At most `MAX_FILE_BYTES` (10 MB). */
  maxFileBytes: number;
  /** The types of file that can be opened and sent, by the ending of their name. Only from `FILE_TYPES`, which is also the default. */
  fileTypes: readonly FileType[];
}

/** One row of the conversation list. */
export interface Conversation {
  key: string;
  name: string;
  email: string | null;
  phone: string | null;
  status: Status;
  topic: string;
  topics: string[];
  channels: string[];
  preview: string;
  /** True when `preview` is an email the owner wrote first, not something this person said. */
  previewIsYours: boolean;
  lastAt: string;
  /** The oldest message still owed an answer. */
  waitingSince: string | null;
  /** What this person wrote. 0 when the owner wrote first and they haven't answered. */
  messageCount: number;
  newCount: number;
  nextAction: string;
  /** The ids of the labels on any of its messages. */
  labels: string[];
  deletedAt: string | null;
}

/** A file that came with a message. `canOpen` is false for one the messenger leaves in the mailbox: another type, or too large. */
export interface TimelineFile extends ReceivedFile {
  canOpen: boolean;
}

export type TimelineItem =
  /** `emailed` is true when it came by email, so the site's mailbox has a copy of its own. */
  | { type: 'message'; id: string; at: string; topic: string; text: string; channel: string; emailed: boolean; files?: TimelineFile[] }
  | { type: 'reply'; id: string; at: string; kind: ReplyKind; to: string; subject: string; text: string; files?: FileInfo[] }
  | { type: 'event'; id: string; at: string; kind: EventKind; text: string };

export interface ConversationList {
  conversations: Conversation[];
  /** The conversation asked for with `open=`, even when a filter leaves it out of the list. */
  open: Conversation | null;
  nextCursor: string | null;
  counts: Record<Status, number> & { trash: number };
  topics: string[];
  channels: string[];
  /** Every label there is, by name. */
  labels: MailLabel[];
  truncated: boolean;
  /** False while the site's email account needs connecting. */
  emailConnected: boolean;
  /** Days before something in the trash is deleted. */
  trashDays: number;
  features: Features;
  /** Identifies this exact answer. Send it back as `known=` to hear only whether something changed. */
  version: string;
}
/** The list's whole answer when nothing changed since the `known` one. */
export interface Unchanged {
  unchanged: true;
}

export interface ConversationDetail {
  conversation: Conversation;
  /** Oldest first. */
  timeline: TimelineItem[];
  /** The subject that keeps a reply in the same email thread. */
  replySubject: string;
  canReply: boolean;
  /** Whether a reply can be saved as a draft in the owner's mailbox now. */
  canDraft: boolean;
  /** What can be attached to a reply now, or null when nothing can. */
  attach: FileRules | null;
  /** Quick replies that can be sent now. */
  quickReplies: Pick<QuickReply, 'id' | 'label'>[];
  /** False while the site's email account needs connecting. */
  emailConnected: boolean;
  /** Days before something in the trash is deleted. */
  trashDays: number;
  features: Features;
}

/** One change for several conversations. */
export type BatchChange = { status: Status } | { trash: true } | { labels: LabelChange };

/** What brings one conversation back to how it was before a batch. Made by the server; the screens only send it back. */
export interface BatchUndo {
  key: string;
  /** When it went to the trash. */
  at?: string;
  /** The status it got, and the ids of the messages that had another one. */
  status?: { to: Status; from: Partial<Record<Status, string[]>> };
  /** The labels each message got or lost. */
  labels?: { ids: string[]; add: string[]; remove: string[] }[];
}

/** What a batch did. Each conversation is in `done` or in `failed`. */
export interface BatchResult {
  done: string[];
  failed: { key: string; error: string }[];
  /** Empty for a conversation that was already as asked, and after an undo. */
  undo: BatchUndo[];
}

/** What to send, or save as a draft: typed `text`, a `template` or a `quickReply`, never more than one. */
export interface ReplyRequest {
  text?: string;
  subject?: string;
  kind?: 'reply' | 'ack';
  template?: string;
  quickReply?: string;
  /** What the owner filled in for the details nobody knew. */
  details?: Record<string, string>;
  /** The `preview` of the email the owner checked. Needed for a template or a quick reply. */
  preview?: string;
}

/** A first email to someone: typed `text` or a `template`, to one address. */
export interface NewEmailRequest extends Pick<ReplyRequest, 'text' | 'template' | 'details' | 'preview'> {
  to: string;
  /** Needed, unless the template has one. It wins over the template's. */
  subject?: string;
}

/** An email exactly as it would be sent. */
export interface EmailPreview {
  subject: string;
  /** Cleaned. Still show it in a sandboxed frame. */
  html: string;
  /** The words alone, without the look. */
  text: string;
  /** Details to ask the owner for. */
  fields: { name: string; required: boolean }[];
  /** Required details still empty. The email can't be sent until they are filled. */
  missing: string[];
  /** Unsafe code that was taken out, by name, for example `script`. */
  removed: string[];
  /** True when nothing is around the words: the site has no company look, or its design is only `{{message}}`. */
  bare: boolean;
}
export interface TemplatePreview extends EmailPreview {
  /** The same email to edit in place: the owner's part is marked `data-msgr-edit`, and each detail in it `data-msgr-detail`. */
  edit: string;
}
export interface ReplyPreview extends EmailPreview {
  to: string;
  format: TemplateFormat;
  /** Identifies this exact email. Send it back, so what goes out is what was checked. */
  preview: string;
}

export interface NewEmailPreview extends ReplyPreview {
  /** The conversation there already is with this person, which the email joins, or null. */
  conversation: Pick<Conversation, 'key' | 'name' | 'status'> | null;
}

export interface TemplateList {
  templates: StoredTemplate[];
  /** Details that fill themselves in. */
  details: string[];
  /** Whether a test can be sent to the owner. */
  canTest: boolean;
}
