// Synthetic people and messages for the catalog, served by the real API handler over an in-memory store.
import { createMessenger, type Messenger } from '../src/server.js';
import { createMemoryMail, createMemoryMailbox, createMemoryStore, createMemoryTemplates } from '../src/testing.js';
import type { CompanyLook, MessengerConfig, NewMessage, NewTemplate, Status } from '../src/types.js';

const ago = (minutes: number): string => new Date(Date.now() - minutes * 60_000).toISOString();
const DAY = 1440;

/** Made-up files: enough of each kind for the server to know it, then filled up to a size. */
const pdf = (size: number): Uint8Array => { const bytes = new Uint8Array(size).fill(32); bytes.set(new TextEncoder().encode('%PDF-1.4\n')); return bytes; };
const photo = (size: number): Uint8Array => { const bytes = new Uint8Array(size); bytes.set([0xff, 0xd8, 0xff, 0xe0]); return bytes; };

const PEOPLE: (Pick<NewMessage, 'name' | 'topic' | 'text' | 'channel'> & { email?: string; phone?: string; minutes: number; status: Status; labels?: string[]; files?: { name: string; bytes: Uint8Array }[] })[] = [
  { name: 'Ada Example', email: 'ada@example.com', topic: 'Workshop dates', text: 'Is there still room for two people on the spring workshop?', channel: 'form', minutes: 3 * DAY, status: 'replied' },
  { name: 'Ada Example', email: 'ada@example.com', topic: 'Workshop dates', text: 'Great, thank you.\n\nWe would both like the morning session. Do we pay now or on the day?', channel: 'email', minutes: 18, status: 'new', labels: ['Workshops', 'Spring'] },
  { name: 'Grace Sample', email: 'grace@example.com', topic: 'Website question', text: 'The opening hours on your page look out of date. Are you open on Saturday?', channel: 'form', minutes: 95, status: 'new' },
  { name: 'Lin Placeholder', phone: '(555) 010-0123', topic: 'Call me back', text: 'I don’t use email much. Please call after three.', channel: 'form', minutes: 6 * 60, status: 'needs-reply', labels: ['Call back'] },
  { name: 'Omar Testcase', email: 'omar@example.com', topic: 'Quote for a garden sign', text: 'I need one wooden sign, about a metre wide. What would that cost?', channel: 'email', minutes: 1.2 * DAY, status: 'needs-reply', labels: ['Quotes'], files: [{ name: 'garden-sketch.pdf', bytes: pdf(248_000) }, { name: 'The gate where the sign goes, seen from the road.jpg', bytes: photo(1_840_000) }, { name: 'measurements.zip', bytes: photo(12_400) }] },
  { name: 'Mei Fictional', email: 'mei@example.com', topic: 'Thank you', text: 'The delivery came today and everything fits.', channel: 'email', minutes: 4 * DAY, status: 'replied' },
  { name: 'Sam Sample', email: 'sam@example.com', topic: 'Invoice copy', text: 'Could you send the March invoice again?', channel: 'email', minutes: 12 * DAY, status: 'closed', labels: ['Invoices'] },
  { name: 'Prize Example', email: 'prize@example.com', topic: 'You have won', text: 'Claim your prize today.', channel: 'form', minutes: 13 * DAY, status: 'spam' },
];

/** What is in the made-up mailbox. The last one is on nobody yet. */
const LABELS = ['Call back', 'Invoices', 'Quotes', 'Spring', 'Workshops', 'Suppliers'];

/** A made-up company. Its colors belong to its emails, not to the screens. */
export const LOOK: CompanyLook = {
  name: 'Example Studio',
  colors: { band: '#1f3d36', accent: '#1f5c4d', page: '#eef2ef' },
  font: 'Georgia, serif',
  contact: { name: 'Robin Example', title: 'Owner', phone: '(555) 010-0199', email: 'hello@example.com', website: 'https://example.com' },
};
const TEMPLATES: Omit<NewTemplate, 'updatedAt'>[] = [
  { name: 'Book a visit', subject: '', body: 'Hi {{first_name}},\n\nThank you for asking about {{topic}}. You can visit us on {{visit_day}}.\n\nReply here if another day suits you better.', format: 'text', status: 'on' },
  { name: 'Price list', subject: 'Our prices', body: '<p>Hi {{first_name}},</p><p>Here are our prices.</p><ul><li>Small sign: 80</li><li>Large sign: 140</li></ul><p><a href="{{website}}">See examples</a></p>', format: 'html', status: 'on' },
  { name: 'Holiday hours', subject: 'We are closed this week', body: 'Hi {{first_name}},\n\nWe are back on Monday.', format: 'text', status: 'off' },
  { name: 'Spring offer', subject: 'Spring offer', body: 'Hi {{first_name}},\n\nThe spring offer has ended.', format: 'text', status: 'archived' },
];

export interface SampleOptions extends Partial<Pick<MessengerConfig, 'signIn' | 'look' | 'features' | 'emailConnected' | 'settings' | 'outgoing'>> {
  /** No messages and no templates at all. */
  empty?: boolean;
  /** Extra people, for a long list. */
  extra?: number;
  /** Gets the messenger behind the screens, for example to receive a message while they are open. */
  onMessenger?: (messenger: Messenger) => void;
  /** Return a Response, or a promise, to replace the answer to one request. */
  intercept?: (method: string, path: string) => Response | Promise<Response> | undefined;
}

export const ALL_ON = { replies: true, notes: true, nextActions: true, trash: true, spam: true, templates: true, quickReplies: true, labels: true, batch: true, newEmails: true, attachments: true };

/** A fetch that answers from sample data, so nothing leaves the page. */
export function sampleFetch({ empty = false, extra = 0, intercept, onMessenger, features = ALL_ON, ...config }: SampleOptions = {}): typeof fetch {
  const store = createMemoryStore();
  const templates = createMemoryTemplates();
  const { mailbox, owner } = createMemoryMailbox();
  const messenger = createMessenger({ store, mailbox, signIn: () => 'allowed', features, look: LOOK, templates, testTo: 'owner@example.com', outgoing: createMemoryMail(), ...config });
  onMessenger?.(messenger);
  const ready = (async () => {
    if (empty) return;
    const labelIds = new Map<string, string>();
    for (const name of LABELS) labelIds.set(name, (await owner.addLabel(name)).id);
    for (const template of TEMPLATES) await templates.insertTemplate({ ...template, updatedAt: ago(DAY) });
    const old = await store.insertMessage({ name: 'Kai Sampleton', email: 'kai@example.com', phone: null, topic: 'Wrong number', text: 'Sorry, this was meant for someone else.', channel: 'form', at: ago(9 * DAY), status: 'closed', sourceRef: null, threadRef: null });
    await store.setDeleted([old!.id], ago(4 * DAY));
    for (const { minutes, email = null, phone = null, labels = [], files, ...person } of PEOPLE) {
      const [at, held, threadRef] = [ago(minutes), labels.map((name) => labelIds.get(name)!), person.channel === 'email' ? `thread:${email}` : null];
      const sourceRef = threadRef && await owner.receive({ ...person, email: email!, at, threadRef, labels: held }, files);
      const row = await store.insertMessage({ ...person, email, phone, at, sourceRef, threadRef, ...(files && { files: files.map(({ name, bytes }, i) => ({ id: String(i + 1), name, size: bytes.length })) }) });
      if (!sourceRef) await store.labels!.changeLabels([row!.id], { add: held, remove: [] });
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
    // In a tab the messenger leaves out.
    await owner.receive({ name: 'Shop Example', email: 'shop@example.com', topic: 'Half price today', text: 'Everything must go.', at: ago(30), category: 'promotions' });
    await messenger.sync();
  })();
  return async (input, init = {}) => {
    await ready;
    const url = new URL(String(input), 'https://site.example');
    const method = init.method ?? 'GET';
    const replaced = await intercept?.(method, url.pathname);
    if (replaced) return replaced;
    // A browser won't let a page set Origin on a real Request, so this stands in for the one a server receives.
    const sent = new Response(init.body ?? null);
    const headers = new Headers({ origin: url.origin, 'content-type': sent.headers.get('content-type') ?? '' });
    const request = { url: url.href, method, headers, body: sent.body, text: () => sent.text() };
    return (await messenger.handle(request as unknown as Request)) ?? new Response('{}', { status: 404 });
  };
}
