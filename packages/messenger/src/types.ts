/**
 * The messenger's contracts. Each site implements these against its own tables, email service and
 * sign-in; the package never imports a database, Gmail or Resend.
 *
 * Every time (`at`, `deletedAt`) is ISO 8601 in UTC with milliseconds, as `Date.toISOString()` writes it,
 * so times compare as strings. An adapter converts whatever its tables hold.
 */

/** Where a conversation stands. */
export const STATUSES = ['new', 'needs-reply', 'replied', 'closed', 'spam'] as const;
export type Status = (typeof STATUSES)[number];

/** `reply` is a real answer. `ack` and `auto-ack` only say "got it", so an answer is still owed. */
export const REPLY_KINDS = ['reply', 'ack', 'auto-ack'] as const;
export type ReplyKind = (typeof REPLY_KINDS)[number];

export type EventKind = 'note' | 'status' | 'next-action';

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
}

/** A message about to be stored. `sourceRef` identifies it at its source, so it is never stored twice. */
export type NewMessage = Omit<StoredMessage, 'id' | 'deletedAt' | 'nextAction'> & { sourceRef: string | null };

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
}
export type NewReply = Omit<StoredReply, 'id'> & { sourceRef: string | null };

/** A private note, or a line of history. */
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
  /** Deletes messages for good, with their replies and events. */
  deleteMessages(ids: string[]): Promise<void>;
}

/** An email ready to send. `html` is already escaped. */
export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Thread to answer in, when there is one. */
  threadRef: string | null;
}

/** A site's way to send email. Throw when it was not sent. */
export interface OutgoingMail {
  send(email: OutgoingEmail): Promise<{ sourceRef?: string | null; threadRef?: string | null } | void>;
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
}

/** A site's mailbox, read on a schedule by `messenger.sync()`. */
export interface IncomingMail {
  fetch(): Promise<{ received: IncomingMessage[]; sent: SentEmail[] }>;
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
}

export interface MessengerConfig {
  store: MessengerStore;
  /** Runs before anything else on every request. Without one, every request is refused. */
  signIn: SignInCheck;
  features?: Partial<Features>;
  /** Needed when `features.replies` is on. */
  outgoing?: OutgoingMail;
  incoming?: IncomingMail;
  /**
   * Whether the site's email account is connected right now. While it isn't, the screens say so and replies are refused.
   * Leave it out when the connection can't be lost.
   */
  emailConnected?: () => boolean | Promise<boolean>;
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
  /** Days before `purgeTrash()` deletes a trashed message. */
  trashDays: number;
  /** Other origins allowed to make changes, for example a local dev server. The API's own origin always is. */
  trustedOrigins: string[];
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
  lastAt: string;
  /** The oldest message still owed an answer. */
  waitingSince: string | null;
  messageCount: number;
  newCount: number;
  nextAction: string;
  deletedAt: string | null;
}

export type TimelineItem =
  | { type: 'message'; id: string; at: string; topic: string; text: string; channel: string }
  | { type: 'reply'; id: string; at: string; kind: ReplyKind; to: string; subject: string; text: string }
  | { type: 'event'; id: string; at: string; kind: EventKind; text: string };

export interface ConversationList {
  conversations: Conversation[];
  nextCursor: string | null;
  counts: Record<Status, number> & { trash: number };
  topics: string[];
  channels: string[];
  truncated: boolean;
  /** False while the site's email account needs connecting. */
  emailConnected: boolean;
  features: Features;
}

export interface ConversationDetail {
  conversation: Conversation;
  /** Oldest first. */
  timeline: TimelineItem[];
  /** The subject that keeps a reply in the same email thread. */
  replySubject: string;
  canReply: boolean;
  /** False while the site's email account needs connecting. */
  emailConnected: boolean;
  features: Features;
}
