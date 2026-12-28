import type { Sort } from '../rules.js';
import type { BatchChange, BatchResult, BatchUndo, Conversation, ConversationDetail, ConversationList, LabelChange, MailLabel, NewEmailPreview, NewEmailRequest, NewTemplate, ReplyPreview, ReplyRequest, Status, StoredTemplate, TemplateList, TemplatePreview, Unchanged } from '../types.js';
import { dayStart } from './time.js';

/** What the list shows. Empty is everything except spam and the trash. */
export type View = Status | 'trash' | '';

export interface ListQuery {
  status: View;
  q: string;
  topic: string;
  channel: string;
  /** The id of a label. */
  label: string;
  /** Days as a date field writes them, for example "2026-01-05". Both are included. */
  since: string;
  until: string;
  sort: Sort;
}
export const NO_FILTERS: ListQuery = { status: '', q: '', topic: '', channel: '', label: '', since: '', until: '', sort: 'recent' };

/** `answered` is false when no usable answer came back, so nobody knows whether the change was made. */
export class RequestError extends Error {
  /** `refused`: the site answered that this owner may not, for example because they are signed out. */
  constructor(message: string, readonly answered: boolean, readonly refused = false) {
    super(message);
  }
}

export interface MessengerClient {
  list(query: ListQuery, cursor?: string | null): Promise<ConversationList>;
  /** The first `rows` of the list again (at least a page), and the open conversation's row, unless both are still what `known` was. */
  refresh(query: ListQuery, rows: number, open: string, known: string): Promise<ConversationList | Unchanged>;
  detail(key: string, trashed?: boolean): Promise<ConversationDetail>;
  open(key: string): Promise<{ status: Status }>;
  setStatus(key: string, status: Status): Promise<{ status: Status }>;
  addNote(key: string, text: string): Promise<unknown>;
  setNextAction(key: string, text: string): Promise<{ nextAction: string }>;
  /** On every message of this person, and in the owner's mailbox. */
  changeLabels(key: string, change: LabelChange): Promise<{ conversation: Conversation | null }>;
  /** Makes it in the owner's mailbox. Resolves to the one that is there when the name is taken. */
  createLabel(name: string): Promise<{ label: MailLabel }>;
  reply(key: string, reply: ReplyRequest, files?: readonly File[]): Promise<{ status: Status }>;
  /** Saves it in the owner's mailbox. `url` opens it, and is empty when the site gave no link. */
  saveDraft(key: string, reply: ReplyRequest, files?: readonly File[]): Promise<{ url: string }>;
  /** What is in a file that came with a message, read from the mailbox now. */
  file(key: string, message: string, id: string, trashed: boolean): Promise<Blob>;
  preview(key: string, reply: ReplyRequest): Promise<ReplyPreview>;
  previewNew(email: NewEmailRequest): Promise<NewEmailPreview>;
  /** Sends a first email to someone. `conversation` is where it is now. */
  sendNew(email: NewEmailRequest): Promise<{ conversation: Conversation | null }>;
  /** Resolves to when, for `restore` to undo just this. */
  trash(key: string): Promise<{ at: string }>;
  /** Everything of this person's in the trash, or only what was moved `at` that time. */
  restore(key: string, at?: string): Promise<unknown>;
  /** Moves one message. `conversation` is what is left outside the trash, or null when that was the only one. */
  trashMessage(key: string, id: string): Promise<{ at: string; conversation: Conversation | null }>;
  /** Brings one message back. `trashed` is what is left in the trash, or null. */
  restoreMessage(key: string, id: string): Promise<{ conversation: Conversation; trashed: Conversation | null }>;
  /** For good, and only from the trash. */
  remove(key: string): Promise<unknown>;
  emptyTrash(): Promise<unknown>;
  /** One change for several conversations, at most `LIMITS.batch`. Resolves also when some of them failed. */
  batch(keys: string[], change: BatchChange): Promise<BatchResult>;
  undoBatch(undo: BatchUndo[]): Promise<BatchResult>;
  templates(): Promise<TemplateList>;
  previewTemplate(template: TemplateWords): Promise<TemplatePreview>;
  /** Sends it to the owner's own address. */
  testTemplate(template: TemplateWords): Promise<{ to: string }>;
  createTemplate(template: TemplateWords): Promise<{ template: StoredTemplate }>;
  changeTemplate(id: string, change: Partial<TemplateWords & Pick<StoredTemplate, 'status'>>): Promise<{ template: StoredTemplate }>;
  removeTemplate(id: string): Promise<unknown>;
}
/** The parts of a template its owner writes. */
export type TemplateWords = Pick<NewTemplate, 'name' | 'subject' | 'body' | 'format'>;

/** Whether the site still answers this owner: their sign-in ended, or their account may not read the messages. */
export type Access = 'ok' | 'signed-out' | 'refused';

/**
 * The messenger's API (`@gemsforge/messenger/server`), as the screens use it. `onAccess` hears from every answer that
 * tells whether the owner is signed in, except one that was asked for before the last one it heard about.
 */
export function createClient(basePath: string, send: typeof fetch, onAccess: (access: Access) => void = () => {}): MessengerClient {
  const base = basePath.replace(/\/+$/, '');
  let asked = 0;
  let told = 0;
  async function request<T>(method: string, path: string, body?: unknown, isFile = false): Promise<T> {
    const id = ++asked;
    const tell = (access: Access) => {
      if (id < told) return;
      told = id;
      onAccess(access);
    };
    let response: Response;
    let data: unknown = null;
    let refused = false;
    try {
      response = await send(base + path, {
        method,
        cache: 'no-store',
        credentials: 'same-origin',
        // The browser names the type of a form itself, with the line that splits it.
        headers: { accept: 'application/json', ...(body !== undefined && !(body instanceof FormData) && { 'content-type': 'application/json' }) },
        ...(body !== undefined && { body: body instanceof FormData ? body : JSON.stringify(body) }),
      });
      // The status is enough: a site's own sign-in check may answer without JSON.
      if (response.status === 401) tell('signed-out');
      if (response.status === 403 && method === 'GET' && /^\/conversations(\?|$)/.test(path)) {
        // The trash is also refused when a site turned it off, so the plain list decides.
        if (path.includes('trash=1')) void request('GET', '/conversations').catch(() => {});
        else tell('refused');
      }
      refused = response.status === 401 || response.status === 403;
      // A sign-in page answers 200 too, and must not be saved as the file.
      if (isFile && response.ok && !/^attachment\b/i.test(response.headers.get('content-disposition') ?? '')) throw new TypeError('Not a file.');
      data = await (isFile && response.ok ? response.blob() : response.json());
    } catch {
      throw new RequestError('', false, refused);
    }
    if (typeof data !== 'object' || data === null) throw new RequestError('', false, refused);
    if (!response.ok) {
      const { error } = data as { error?: unknown };
      if (typeof error !== 'string') throw new RequestError('', false, refused);
      throw new RequestError(error, true, refused);
    }
    tell('ok');
    return data as T;
  }
  const at = (key: string, action = ''): string => `/conversations/${encodeURIComponent(key)}${action}`;
  /** A reply alone is JSON. With files it is a form: the same JSON in `reply`, and each file in `files`. */
  const withFiles = (reply: ReplyRequest, files: readonly File[] = []): ReplyRequest | FormData => {
    if (!files.length) return reply;
    const form = new FormData();
    form.append('reply', JSON.stringify(reply));
    for (const file of files) form.append('files', file, file.name);
    return form;
  };
  const listed = <T>({ status, q, topic, channel, label, since, until, sort }: ListQuery, more: Record<string, string | null | undefined>): Promise<T> => {
    const params = new URLSearchParams();
    const values = { ...(status === 'trash' ? { trash: '1' } : { status }), q, topic, channel, label, since: dayStart(since), until: dayStart(until, 1), sort: sort === 'recent' ? '' : sort, ...more };
    for (const [name, value] of Object.entries(values)) if (value) params.set(name, value);
    const search = params.toString();
    return request('GET', `/conversations${search && `?${search}`}`);
  };
  return {
    list: (query, cursor) => listed(query, { cursor }),
    refresh: (query, rows, open, known) => listed(query, { rows: rows ? String(rows) : '', open, known }),
    detail: (key, trashed = false) => request('GET', at(key, trashed ? '?trash=1' : '')),
    open: (key) => request('POST', at(key, '/open'), {}),
    setStatus: (key, status) => request('PATCH', at(key, '/status'), { status }),
    addNote: (key, text) => request('POST', at(key, '/notes'), { text }),
    setNextAction: (key, text) => request('PUT', at(key, '/next-action'), { text }),
    changeLabels: (key, change) => request('PATCH', at(key, '/labels'), change),
    createLabel: (name) => request('POST', '/labels', { name }),
    reply: (key, reply, files) => request('POST', at(key, '/replies'), withFiles(reply, files)),
    saveDraft: (key, reply, files) => request('POST', at(key, '/drafts'), withFiles(reply, files)),
    file: (key, message, id, trashed) => request('GET', at(key, `/messages/${encodeURIComponent(message)}/files/${encodeURIComponent(id)}${trashed ? '?trash=1' : ''}`), undefined, true),
    preview: (key, reply) => request('POST', at(key, '/preview'), reply),
    previewNew: (email) => request('POST', '/emails/preview', email),
    sendNew: (email) => request('POST', '/emails', email),
    trash: (key) => request('POST', at(key, '/trash'), {}),
    restore: (key, when) => request('POST', at(key, `/restore${when ? `?at=${encodeURIComponent(when)}` : ''}`), {}),
    trashMessage: (key, id) => request('POST', at(key, `/messages/${encodeURIComponent(id)}/trash`), {}),
    restoreMessage: (key, id) => request('POST', at(key, `/messages/${encodeURIComponent(id)}/restore`), {}),
    remove: (key) => request('DELETE', at(key, '?trash=1')),
    emptyTrash: () => request('DELETE', '/trash'),
    batch: (keys, change) => request('POST', '/batch', { keys, ...change }),
    undoBatch: (undo) => request('POST', '/batch/undo', { undo }),
    templates: () => request('GET', '/templates'),
    previewTemplate: (template) => request('POST', '/templates/preview', template),
    testTemplate: (template) => request('POST', '/templates/test', template),
    createTemplate: (template) => request('POST', '/templates', template),
    changeTemplate: (id, change) => request('PATCH', `/templates/${encodeURIComponent(id)}`, change),
    removeTemplate: (id) => request('DELETE', `/templates/${encodeURIComponent(id)}`),
  };
}
