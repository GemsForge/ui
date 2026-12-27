import type { Sort } from '../rules.js';
import type { ConversationDetail, ConversationList, Status } from '../types.js';
import { dayStart } from './time.js';

export interface ListQuery {
  /** Empty shows everything except spam. */
  status: Status | '';
  q: string;
  topic: string;
  channel: string;
  /** Days as a date field writes them, for example "2026-01-05". Both are included. */
  since: string;
  until: string;
  sort: Sort;
}
export const NO_FILTERS: ListQuery = { status: '', q: '', topic: '', channel: '', since: '', until: '', sort: 'recent' };

/** `answered` is false when no usable answer came back, so nobody knows whether the change was made. */
export class RequestError extends Error {
  constructor(message: string, readonly answered: boolean) {
    super(message);
  }
}

export interface MessengerClient {
  list(query: ListQuery, cursor?: string | null): Promise<ConversationList>;
  detail(key: string): Promise<ConversationDetail>;
  open(key: string): Promise<{ status: Status }>;
  setStatus(key: string, status: Status): Promise<{ status: Status }>;
  addNote(key: string, text: string): Promise<unknown>;
  setNextAction(key: string, text: string): Promise<{ nextAction: string }>;
  reply(key: string, text: string, subject: string): Promise<{ status: Status }>;
}

/** The messenger's API (`@gemsforge/messenger/server`), as the screens use it. */
export function createClient(basePath: string, send: typeof fetch): MessengerClient {
  const base = basePath.replace(/\/+$/, '');
  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    let response: Response;
    let data: unknown = null;
    try {
      response = await send(base + path, {
        method,
        cache: 'no-store',
        credentials: 'same-origin',
        headers: { accept: 'application/json', ...(body !== undefined && { 'content-type': 'application/json' }) },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      });
      data = await response.json();
    } catch {
      throw new RequestError('', false);
    }
    if (typeof data !== 'object' || data === null) throw new RequestError('', false);
    if (!response.ok) {
      const { error } = data as { error?: unknown };
      if (typeof error !== 'string') throw new RequestError('', false);
      throw new RequestError(error, true);
    }
    return data as T;
  }
  const at = (key: string, action = ''): string => `/conversations/${encodeURIComponent(key)}${action}`;
  return {
    list({ status, q, topic, channel, since, until, sort }, cursor) {
      const params = new URLSearchParams();
      const values = { status, q, topic, channel, since: dayStart(since), until: dayStart(until, 1), sort: sort === 'recent' ? '' : sort, cursor };
      for (const [name, value] of Object.entries(values)) if (value) params.set(name, value);
      const search = params.toString();
      return request('GET', `/conversations${search && `?${search}`}`);
    },
    detail: (key) => request('GET', at(key)),
    open: (key) => request('POST', at(key, '/open'), {}),
    setStatus: (key, status) => request('PATCH', at(key, '/status'), { status }),
    addNote: (key, text) => request('POST', at(key, '/notes'), { text }),
    setNextAction: (key, text) => request('PUT', at(key, '/next-action'), { text }),
    reply: (key, text, subject) => request('POST', at(key, '/replies'), { text, ...(subject && { subject }) }),
  };
}
