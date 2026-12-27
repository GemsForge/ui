// Synthetic people and messages for the catalog, served by the real API handler over an in-memory store.
import { createMessenger } from '../src/server.js';
import { createMemoryStore } from '../src/testing.js';
import type { MessengerConfig, NewMessage, Status } from '../src/types.js';

const ago = (minutes: number): string => new Date(Date.now() - minutes * 60_000).toISOString();
const DAY = 1440;

const PEOPLE: (Pick<NewMessage, 'name' | 'topic' | 'text' | 'channel'> & { email?: string; phone?: string; minutes: number; status: Status })[] = [
  { name: 'Ada Example', email: 'ada@example.com', topic: 'Workshop dates', text: 'Is there still room for two people on the spring workshop?', channel: 'form', minutes: 3 * DAY, status: 'replied' },
  { name: 'Ada Example', email: 'ada@example.com', topic: 'Workshop dates', text: 'Great, thank you.\n\nWe would both like the morning session. Do we pay now or on the day?', channel: 'email', minutes: 18, status: 'new' },
  { name: 'Grace Sample', email: 'grace@example.com', topic: 'Website question', text: 'The opening hours on your page look out of date. Are you open on Saturday?', channel: 'form', minutes: 95, status: 'new' },
  { name: 'Lin Placeholder', phone: '(555) 010-0123', topic: 'Call me back', text: 'I don’t use email much. Please call after three.', channel: 'form', minutes: 6 * 60, status: 'needs-reply' },
  { name: 'Omar Testcase', email: 'omar@example.com', topic: 'Quote for a garden sign', text: 'I need one wooden sign, about a metre wide. What would that cost?', channel: 'email', minutes: 1.2 * DAY, status: 'needs-reply' },
  { name: 'Mei Fictional', email: 'mei@example.com', topic: 'Thank you', text: 'The delivery came today and everything fits.', channel: 'email', minutes: 4 * DAY, status: 'replied' },
  { name: 'Sam Sample', email: 'sam@example.com', topic: 'Invoice copy', text: 'Could you send the March invoice again?', channel: 'email', minutes: 12 * DAY, status: 'closed' },
  { name: 'Prize Example', email: 'prize@example.com', topic: 'You have won', text: 'Claim your prize today.', channel: 'form', minutes: 13 * DAY, status: 'spam' },
];

export interface SampleOptions extends Partial<Pick<MessengerConfig, 'features' | 'emailConnected' | 'settings'>> {
  /** No messages at all. */
  empty?: boolean;
  /** Extra people, for a long list. */
  extra?: number;
  /** Return a Response, or a promise, to replace the answer to one request. */
  intercept?: (method: string, path: string) => Response | Promise<Response> | undefined;
}

export const ALL_ON = { replies: true, notes: true, nextActions: true, trash: true, spam: true };

/** A fetch that answers from sample data, so nothing leaves the page. */
export function sampleFetch({ empty = false, extra = 0, intercept, features = ALL_ON, ...config }: SampleOptions = {}): typeof fetch {
  const store = createMemoryStore();
  const messenger = createMessenger({ store, signIn: () => 'allowed', features, outgoing: { send: async () => ({}) }, ...config });
  const ready = (async () => {
    if (empty) return;
    for (const { minutes, email = null, phone = null, ...person } of PEOPLE) {
      const row = await store.insertMessage({ ...person, email, phone, at: ago(minutes), sourceRef: null, threadRef: null });
      if (person.name === 'Ada Example' && person.status === 'replied') {
        await store.insertReply({ messageId: row!.id, at: ago(2.8 * DAY), kind: 'reply', to: 'ada@example.com', subject: 'Re: Workshop dates', text: 'Hi Ada, yes, there are four places left. Morning or afternoon?', sourceRef: null, threadRef: null });
        await store.insertEvent({ messageId: row!.id, at: ago(2.8 * DAY), kind: 'status', text: 'Needs reply → Replied (you replied)' });
        await store.insertEvent({ messageId: row!.id, at: ago(2.7 * DAY), kind: 'note', text: 'Came last year too. Prefers the front row.' });
      }
      if (person.name === 'Omar Testcase') await store.setNextAction([row!.id], 'Ask the workshop for a price');
    }
    for (let i = 1; i <= extra; i++) {
      await store.insertMessage({ name: `Person ${i} Example`, email: `person${i}@example.com`, phone: null, topic: `Question ${i}`, text: 'Hello, I have a question.', channel: 'form', at: ago((14 + i) * DAY), status: 'replied', sourceRef: null, threadRef: null });
    }
  })();
  return async (input, init = {}) => {
    await ready;
    const url = new URL(String(input), 'https://site.example');
    const method = init.method ?? 'GET';
    const replaced = await intercept?.(method, url.pathname);
    if (replaced) return replaced;
    // A browser won't let a page set Origin on a real Request, so this stands in for the one a server receives.
    const request = { url: url.href, method, headers: new Headers({ origin: url.origin }), text: async () => String(init.body ?? '') };
    return (await messenger.handle(request as unknown as Request)) ?? new Response('{}', { status: 404 });
  };
}
