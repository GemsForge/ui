// The screens (GemsForge/ui#207) in jsdom, over the real API handler and an in-memory store. Layout, contrast and
// scrolling are checked in a browser: the Storybook smoke runs every story, and KeepsYourPlace checks the scroll position.
import '../../ui/test/dom.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createElement as h, StrictMode, act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { createMessenger } from '../dist/server.js';
import { createMemoryMail, createMemoryMailbox, createMemoryStore, createMemoryTemplates } from '../dist/testing.js';
import { Messenger } from '../dist/react/index.js';
import { readEmail } from '../dist/react/EmailEditor.js';
import { dayStart, fullTime, shortTime } from '../dist/react/time.js';
import { withDefaults } from '../dist/react/words.js';
import { hueOf } from '../dist/react/Labels.js';

const ON = { replies: true, notes: true, nextActions: true, trash: true, spam: true };
const ORIGIN = 'https://site.example.com';
const minutesAgo = (n) => new Date(Date.now() - n * 60_000).toISOString();
const settle = (ms = 30) => act(async () => new Promise((resolve) => setTimeout(resolve, ms)));

/** Mounts the messenger on a site with synthetic people. `intercept` may answer a request itself; `hold` delays a finished answer. */
async function site(t, { props = {}, ready, intercept, hold, people, strict = false, ...config } = {}) {
  const store = createMemoryStore();
  const mail = [];
  const messenger = createMessenger({ store, signIn: () => 'allowed', features: ON, onError: () => {}, outgoing: { send: async (email) => { mail.push(email); } }, ...config });
  for (const person of people ?? [
    { name: 'Ada Example', email: 'ada@example.com', topic: 'Workshop', text: 'Is there room?', channel: 'form', at: minutesAgo(5) },
    { name: 'Grace Sample', email: 'grace@example.com', topic: 'Hours', text: 'Open on Saturday?', channel: 'email', at: minutesAgo(10) },
    { name: 'Lin Placeholder', phone: '(555) 010-0123', topic: 'Call me', text: 'After three, please.', channel: 'form', at: minutesAgo(15) },
  ]) await messenger.receive(person);
  await ready?.(messenger);
  const calls = [];
  const send = async (path, init = {}) => {
    calls.push(`${init.method} ${path}`);
    const own = await intercept?.(init.method, path, init);
    const answer = own ?? await messenger.handle(new Request(ORIGIN + path, { method: init.method, body: init.body, headers: { origin: ORIGIN } }));
    await hold?.(init.method, path);
    return answer;
  };
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const app = h(Messenger, { fetch: send, ...props });
  await act(async () => root.render(strict ? h(StrictMode, null, app) : app));
  await settle();
  t.after(async () => { await act(async () => root.unmount()); host.remove(); });
  const button = (name) => [...host.querySelectorAll('button')].find((el) => (el.getAttribute('aria-label') ?? el.textContent).trim().startsWith(name));
  const rows = () => [...host.querySelectorAll('[role="row"]')];
  const row = (name) => rows().find((el) => el.textContent.startsWith(name));
  const click = async (el) => { assert.ok(el, 'the control is there'); await act(async () => el.click()); await settle(); };
  const type = async (el, value) => {
    const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement : el.tagName === 'SELECT' ? window.HTMLSelectElement : window.HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, value);
      el.dispatchEvent(new window.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    });
    await settle();
  };
  const box = () => host.querySelector('.msgr-box textarea');
  return { host, store, mail, calls, messenger, button, rows, row, click, type, box, text: () => host.textContent };
}
const refuse = (error, status = 500) => Response.json({ error }, { status });
const names = (s) => s.rows().map((el) => el.querySelector('.msgr-row__name').textContent);

test('lists everyone, and opening someone new marks them Needs reply without moving the list', async (t) => {
  const s = await site(t, { strict: true, props: { channelNames: { form: 'Contact form' } } });
  assert.deepEqual(names(s), ['Ada Example', 'Grace Sample', 'Lin Placeholder']);
  assert.match(s.row('Ada').textContent, /New.*Contact form/);
  assert.equal(s.button('New').textContent.trim(), 'New 3');
  await s.click(s.button('New'));
  await s.click(s.row('Grace'));
  assert.deepEqual(names(s), ['Ada Example', 'Grace Sample', 'Lin Placeholder'], 'the row stays, although it is no longer New');
  assert.match(s.row('Grace').textContent, /Needs reply/);
  assert.equal(s.button('New').textContent.trim(), 'New 2');
  assert.equal(s.button('Needs reply').textContent.trim(), 'Needs reply 1');
  assert.match(s.row('Grace').getAttribute('aria-label'), /, open$/, 'the open row says so');
  assert.equal(s.host.querySelector('h2').textContent, 'Hours');
  assert.equal(s.calls.filter((call) => call.startsWith('POST') && call.endsWith('/open')).length, 1, 'opened once, even in strict mode');
});

test('search, statuses and filters ask the server, and Clear undoes them', async (t) => {
  const s = await site(t);
  await s.type(s.host.querySelector('input[type="search"]'), 'saturday');
  await settle(300);
  assert.deepEqual(names(s), ['Grace Sample']);
  await s.type(s.host.querySelector('input[type="search"]'), 'zebra');
  await settle(300);
  assert.match(s.text(), /Nothing found/);
  await s.click(s.button('Clear'));
  await settle(300);
  assert.equal(names(s).length, 3);
  await s.click(s.button('Filters'));
  const select = (label) => document.getElementById([...s.host.querySelectorAll('label')].find((el) => el.textContent === label).htmlFor);
  await s.type(select('Source'), 'form');
  await s.type(select('Sort'), 'name');
  assert.deepEqual(names(s), ['Ada Example', 'Lin Placeholder']);
  assert.match(s.button('Filters').textContent, /\(2\)/);
  await s.type(select('To'), '2020-01-01');
  assert.match(s.text(), /Nothing found/);
});

test('a reply is sent once, shows in the conversation and marks it Replied', async (t) => {
  const s = await site(t);
  await s.click(s.row('Ada'));
  assert.equal(s.button('Send').getAttribute('aria-disabled'), 'true', 'nothing to send yet');
  await s.type(s.box(), 'Yes, two places.');
  await act(async () => { s.button('Send').click(); s.button('Send').click(); });
  await settle();
  assert.deepEqual(s.mail.map(({ to, subject, text }) => [to, subject, text]), [['ada@example.com', 'Re: Workshop', 'Yes, two places.']]);
  assert.equal(s.box().value, '');
  assert.match(s.host.querySelector('.msgr-timeline').textContent, /You.*Yes, two places\./);
  assert.match(s.host.querySelector('.msgr-box').textContent, /Sent\./);
  assert.match(s.row('Ada').textContent, /Replied/);
});

test('the subject can be changed, and a blank one keeps the thread', async (t) => {
  const s = await site(t);
  await s.click(s.row('Ada'));
  await s.click(s.button('Subject'));
  const subject = s.host.querySelector('.msgr-box input');
  assert.equal(subject.value, 'Re: Workshop');
  await s.type(subject, 'Your places');
  await s.type(s.box(), 'Booked.');
  await s.click(s.button('Send'));
  await s.type(s.host.querySelector('.msgr-box input'), '');
  assert.equal(s.host.querySelector('.msgr-box input').value, '', 'it can be emptied');
  await s.type(s.box(), 'See you there.');
  await s.click(s.button('Send'));
  assert.deepEqual(s.mail.map((email) => email.subject), ['Your places', 'Re: Workshop']);
});

test('a reply that fails keeps its text and says so, also after moving to someone else', async (t) => {
  let release;
  const s = await site(t, { intercept: (_method, path) => (path.endsWith('/replies') ? new Promise((resolve) => { release = () => resolve(refuse('The email wasn’t sent. Please try again.', 502)); }) : undefined) });
  await s.click(s.row('Ada'));
  await s.type(s.box(), 'Yes.');
  await s.click(s.button('Send'));
  await s.click(s.row('Grace'));
  assert.equal(s.box().value, '', 'each person has their own text');
  await act(async () => release());
  await settle();
  assert.match(s.row('Ada').textContent, /Not sent/);
  await s.click(s.row('Ada'));
  assert.equal(s.box().value, 'Yes.');
  assert.match(s.host.querySelector('.msgr-box [role="alert"]').textContent, /wasn’t sent/);
});

test('no answer to a reply never claims it was not sent', async (t) => {
  const s = await site(t, { intercept: (_method, path) => { if (path.endsWith('/replies')) throw new TypeError('network'); } });
  await s.click(s.row('Ada'));
  await s.type(s.box(), 'Yes.');
  await s.click(s.button('Send'));
  assert.match(s.host.querySelector('.msgr-box [role="alert"]').textContent, /Check your sent email/);
  assert.match(s.row('Ada').textContent, /No answer/);
  assert.doesNotMatch(s.row('Ada').textContent, /Not sent/);
});

test('notes, next action and status are saved', async (t) => {
  const s = await site(t);
  await s.click(s.row('Ada'));
  await s.type(s.box(), 'Prefers mornings');
  await s.click(s.button('Private note'));
  assert.equal(s.mail.length, 0, 'a note is never emailed');
  assert.match(s.host.querySelector('.msgr-said--note').textContent, /Private note.*Prefers mornings/);
  await s.click(s.button('Add next action'));
  const field = s.host.querySelector('.msgr-next input');
  assert.equal(document.activeElement, field);
  await s.type(field, 'Book the room');
  await s.click(s.button('Save'));
  assert.match(s.row('Ada').textContent, /Next: Book the room/);
  assert.equal(document.activeElement, s.button('Edit'), 'focus comes back');
  await s.click([...s.host.querySelectorAll('.msgr-actions button')].find((el) => el.getAttribute('aria-label') === 'Close'));
  assert.match(s.row('Ada').textContent, /Closed/);
  assert.equal(s.host.querySelector('.msgr-head select').value, 'closed');
  await s.type(s.host.querySelector('.msgr-head select'), 'new');
  assert.match(s.row('Ada').textContent, /New/, 'New can be set by hand and stays');
});

test('an older answer that arrives late does not undo a change', async (t) => {
  let release;
  let slow = false;
  const s = await site(t, { hold: (method) => (slow && method === 'GET' ? new Promise((resolve) => { slow = false; release = resolve; }) : undefined) });
  await s.click(s.row('Ada'));
  await s.type(s.box(), 'Yes.');
  slow = true;
  await s.click(s.button('Send'));
  await s.click([...s.host.querySelectorAll('.msgr-actions button')].find((el) => el.getAttribute('aria-label') === 'Close'));
  await act(async () => release());
  await settle();
  assert.equal(s.host.querySelector('.msgr-head select').value, 'closed');
});

test('a switched-off feature is not shown', async (t) => {
  const s = await site(t, { features: {} });
  await s.store.setNextAction((await s.store.findMessages({ by: 'email', value: 'ada@example.com' }, { trashed: false })).map((row) => row.id), 'Hidden step');
  await s.click(s.row('Ada'));
  for (const name of ['Send', 'Private note', 'Add next action', 'Edit', 'Subject', 'Spam']) assert.equal(s.button(name), undefined, name);
  assert.equal(s.box(), null);
  assert.doesNotMatch(s.text(), /Hidden step/);
  assert.ok(![...s.host.querySelectorAll('.msgr-head option')].some((el) => el.value === 'spam'));
});

test('email not connected: a notice with the way to connect, and no Send', async (t) => {
  const s = await site(t, { emailConnected: () => false, props: { connectHref: '/connect' } });
  assert.match(s.text(), /Email isn’t connected/);
  assert.equal(s.host.querySelector('a[href="/connect"]').textContent, 'Connect');
  await s.click(s.row('Ada'));
  assert.equal(s.button('Send'), undefined);
  assert.ok(s.button('Private note'), 'notes still work');
});

test('a site’s own links show beside the reply tools, also when email isn’t connected', async (t) => {
  const links = ({ email, name }) => (email ? [{ label: 'Invoices', href: `/invoices?to=${encodeURIComponent(email)}` }, { label: `About ${name}`, href: '/people/1' }] : []);
  const own = (s) => [...s.host.querySelectorAll('.msgr-tools a')].map((el) => [el.textContent, el.getAttribute('href')]);
  const ada = [['Invoices', '/invoices?to=ada%40example.com'], ['About Ada Example', '/people/1']];
  for (const emailConnected of [() => true, () => false]) {
    const s = await site(t, { emailConnected, props: { links } });
    await s.click(s.row('Ada'));
    assert.deepEqual(own(s), ada);
    assert.equal(Boolean(s.button('Preview')), emailConnected());
  }
  const s = await site(t, { props: { links } });
  await s.click(s.row('Lin'));
  assert.equal(s.host.querySelector('.msgr-tools'), null, 'none for someone it gives none');
});

test('someone with only a phone number can be called and noted, not emailed', async (t) => {
  const s = await site(t);
  await s.click(s.row('Lin'));
  assert.equal(s.host.querySelector('a[href="tel:5550100123"]').textContent, '(555) 010-0123');
  assert.equal(s.button('Send'), undefined);
  assert.match(s.host.querySelector('.msgr-box').textContent, /No email address/);
});

test('loading, empty and error states, and Try again', async (t) => {
  const waiting = await site(t, { intercept: () => new Promise(() => {}) });
  assert.match(waiting.host.querySelector('.msgr-list').textContent, /Loading/);
  const empty = await site(t, { people: [] });
  assert.match(empty.text(), /No messages yet/);
  let down = true;
  const s = await site(t, { intercept: (_method, path) => (down && !path.includes('/open') ? refuse('Something went wrong.') : undefined) });
  assert.match(s.host.querySelector('[role="alert"]').textContent, /Couldn’t load messages.*Something went wrong/);
  down = false;
  await s.click(s.button('Try again'));
  assert.equal(names(s).length, 3);
  down = true;
  await s.click(s.row('Ada'));
  assert.match(s.host.querySelector('.msgr-talk [role="alert"]').textContent, /Couldn’t open/);
  down = false;
  await s.click(s.button('Try again'));
  assert.match(s.host.querySelector('.msgr-timeline').textContent, /Is there room/);
});

test('an answer that is not the messenger’s, like a sign-in page, is an error and not a crash', async (t) => {
  const s = await site(t, { intercept: () => new Response('<!doctype html><title>Sign in</title>', { headers: { 'content-type': 'text/html' } }) });
  assert.match(s.host.querySelector('[role="alert"]').textContent, /No answer from the site/);
});

test('long lists load more, once each', async (t) => {
  const people = Array.from({ length: 7 }, (_, i) => ({ name: `Person ${i}`, email: `p${i}@example.com`, text: 'Hello', channel: 'form', at: minutesAgo(i + 1) }));
  const s = await site(t, { people, settings: { pageSize: 3 } });
  await s.click(s.button('Show more'));
  await s.click(s.button('Show more'));
  assert.deepEqual(names(s), people.map((person) => person.name));
  assert.equal(s.button('Show more'), undefined);
});

test('the list is one Tab stop: arrows move and Enter opens', async (t) => {
  const s = await site(t);
  const press = (key) => act(async () => {
    for (const type of ['keydown', 'keyup']) document.activeElement.dispatchEvent(new window.KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
  });
  await act(async () => s.row('Ada').focus());
  await press('ArrowDown');
  assert.equal(document.activeElement, s.row('Grace'));
  assert.equal(s.host.querySelector('.msgr-talk'), null, 'moving does not open or mark anything as read');
  await press('Enter');
  await settle();
  assert.equal(s.host.querySelector('h2').textContent, 'Hours');
  assert.equal(document.activeElement, s.row('Grace'), 'focus stays in the list beside it');
});

test('where only one pane fits, focus goes into the conversation and Back returns to its row', async (t) => {
  const style = document.createElement('style');
  style.textContent = '[data-view="detail"] > .gf-list-detail__list { display: none }';
  document.head.append(style);
  t.after(() => style.remove());
  const s = await site(t);
  await s.click(s.row('Grace'));
  assert.equal(document.activeElement, s.host.querySelector('h2'));
  await s.click(s.button('Back'));
  assert.equal(document.activeElement, s.row('Grace'));
});

test('messages are text: nothing typed can become markup', async (t) => {
  const s = await site(t, { people: [{ name: '<b>Ada</b>', email: 'ada@example.com', topic: '<i>Hi</i>', text: '<img src=x onerror=alert(1)>', channel: 'form', at: minutesAgo(1) }] });
  await s.click(s.rows()[0]);
  assert.equal(s.host.querySelector('img, b, i'), null);
  assert.match(s.host.querySelector('.msgr-timeline').textContent, /<img src=x/);
});

test('a site changes the words, and history follows them', async (t) => {
  const s = await site(t, { props: { words: { send: 'Send reply', statuses: { 'needs-reply': 'Waiting' } } } });
  await s.click(s.row('Ada'));
  assert.ok(s.button('Send reply'));
  assert.match(s.host.querySelector('.msgr-event').textContent, /^Waiting · /);
  assert.doesNotMatch(s.text(), /Needs reply/);
});

test('the history says why a status changed, in the site\'s words', async (t) => {
  const s = await site(t, { props: { words: { reasons: { 'message restored': 'Put back' } } } });
  const [message] = await s.store.findMessages({ by: 'email', value: 'ada@example.com' }, { trashed: false });
  const events = ['Replied → Closed (set by you)', 'Needs reply → Replied (you replied)', 'Needs reply → Replied (you replied by email)', 'Needs reply → Replied (message deleted)', 'Replied → Needs reply (message restored)', 'New → Closed (moved from the old site)', 'New → Closed (toString)', 'New → Closed ()'];
  for (const [i, text] of events.entries()) await s.store.insertEvent({ messageId: message.id, at: new Date(Date.now() + i).toISOString(), kind: 'status', text });
  await s.click(s.row('Ada'));
  const lines = [...s.host.querySelectorAll('.msgr-event')].map((el) => el.textContent.slice(0, -el.querySelector('time').textContent.length));
  assert.deepEqual(lines.toSorted(), ['Needs reply · Opened · ', 'Closed · Set by you · ', 'Replied · ', 'Replied · From your mailbox · ', 'Replied · Message deleted · ', 'Needs reply · Put back · ', 'Closed · moved from the old site · ', 'Closed · toString · ', 'Closed · '].toSorted());
});

test('no brand and no fixed colours are built in', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|!important/i);
  assert.doesNotMatch(css, /--(brand|prism)-/);
  const dir = new URL('../src/react/', import.meta.url);
  for (const file of readdirSync(dir)) {
    const code = readFileSync(new URL(file, dir), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').replace(/from '@gemsforge\/ui'/g, '');
    assert.doesNotMatch(code, /gemsforge|prism|#[0-9a-f]{6}\b/i, file);
  }
});

test('renders on a server without a browser', () => {
  assert.match(renderToString(h(Messenger, { title: 'Messages' })), /<h1[^>]*>Messages<\/h1>/);
});

test('times read the way people say them', () => {
  const words = withDefaults();
  const now = new Date(2026, 0, 5, 15, 0);
  const at = (...parts) => new Date(...parts).toISOString();
  const plain = (value) => value.replace(/\s/g, ' ');
  assert.equal(plain(shortTime(at(2026, 0, 5, 9, 42), words, 'en-US', now)), '9:42 AM');
  assert.equal(shortTime(at(2026, 0, 4, 23, 59), words, 'en-US', now), 'Yesterday');
  assert.equal(shortTime(at(2025, 11, 4), words, 'en-US', now), 'Dec 4, 2025');
  assert.equal(plain(fullTime(at(2026, 0, 5, 9, 42), words, 'en-US', now)), 'Today, 9:42 AM');
  assert.equal(dayStart('2026-01-31', 1), at(2026, 1, 1));
  assert.equal(dayStart(''), null);
});

// Templates, quick replies and the trash (GemsForge/ui#208).
const LOOK = { name: 'Example Studio' };
async function full(t, over = {}) {
  const templates = createMemoryTemplates();
  const add = (more) => templates.insertTemplate({ name: 'Visit', subject: '', body: 'Hi {{first_name}}, see you {{visit_day}}.', format: 'text', status: 'on', updatedAt: minutesAgo(1), ...more });
  await add();
  await add({ name: 'Hours', body: 'Open all day.', status: 'off' });
  const s = await site(t, { features: { ...ON, templates: true, quickReplies: true }, look: LOOK, templates, ...over });
  const field = (label) => [...s.host.querySelectorAll('input, select, textarea')].find((el) => (el.labels?.[0]?.textContent ?? '').startsWith(label));
  const tool = (name) => [...s.host.querySelectorAll('.msgr-tools button')].find((el) => el.textContent === name);
  return { ...s, templates, field, tool, frame: () => s.host.querySelector('iframe'), sends: () => s.calls.filter((call) => call.endsWith('/replies')) };
}
const off = (el) => el.getAttribute('aria-disabled') === 'true';

test('a template asks for what is missing, shows the email, and sends only on Send', async (t) => {
  const s = await full(t);
  await s.click(s.row('Ada'));
  await s.type(s.box(), 'My own words');
  await s.click(s.tool('Template'));
  assert.deepEqual([...s.field('Template').options].map((option) => option.textContent), ['Choose a template.', 'Visit'], 'only templates that are on');
  assert.ok(off(s.button('Send')));
  assert.equal(s.frame().getAttribute('sandbox'), '');
  assert.match(s.frame().srcdoc, /Content-Security-Policy.*Example Studio.*<mark[^>]*>\[Visit day\]/s);
  await s.type(s.field('Visit day'), 'Monday');
  assert.ok(off(s.button('Send')), 'the email on screen is not the latest yet');
  await settle(450);
  assert.match(s.frame().srcdoc, /see you Monday/);
  assert.equal(s.sends().length, 0);
  await s.click(s.button('Send'));
  assert.equal(s.mail.length, 1);
  assert.match(s.mail[0].html, /Hi Ada, see you Monday\./);
  assert.match(s.text(), /Sent\./);
  assert.equal(s.box().value, 'My own words', 'typed words are kept');
});

test('a quick reply is checked, sent, and leaves the conversation open', async (t) => {
  const s = await full(t);
  await s.click(s.row('Ada'));
  await s.click(s.button('Got it'));
  assert.match(s.frame().srcdoc, /Hi Ada/);
  assert.equal(s.mail.length, 0);
  await s.click(s.button('Cancel'));
  assert.equal(document.activeElement, s.box());
  await s.click(s.button('Got it'));
  await s.click(s.button('Edit'));
  assert.match(s.box().value, /^Hi Ada,/);
  assert.equal(s.button('Got it'), undefined, 'not offered while something is typed');
  await s.type(s.box(), '');
  await s.click(s.button('Got it'));
  await s.click(s.button('Send'));
  assert.equal(s.mail.length, 1);
  assert.match(s.row('Ada').textContent, /Needs reply/);
  assert.match(s.text(), /Quick reply/);
});

test('an email that changed after it was checked is not sent, and is shown again', async (t) => {
  const s = await full(t);
  await s.click(s.row('Ada'));
  await s.click(s.tool('Template'));
  await s.type(s.field('Visit day'), 'Monday');
  await settle(450);
  await s.templates.updateTemplate((await s.templates.listTemplates())[0].id, { body: 'New words {{visit_day}}' });
  await s.click(s.button('Send'));
  assert.equal(s.mail.length, 0);
  assert.match(s.host.querySelector('[role="alert"]').textContent, /changed/);
  await settle(450);
  assert.match(s.frame().srcdoc, /New words Monday/);
  await s.click(s.button('Send'));
  assert.equal(s.mail.length, 1);
});

test('trash: move, undo, restore and delete, each asked or undoable', async (t) => {
  const s = await full(t);
  await s.click(s.row('Ada'));
  await s.click(s.button('Move to trash'));
  assert.deepEqual(names(s), ['Grace Sample', 'Lin Placeholder']);
  assert.equal(document.activeElement, s.button('Undo'));
  assert.equal(s.button('Trash').textContent.trim(), 'Trash 1');
  await s.click(s.button('Undo'));
  assert.deepEqual(names(s), ['Ada Example', 'Grace Sample', 'Lin Placeholder']);
  for (const name of ['Ada', 'Grace', 'Lin']) { await s.click(s.row(name)); await s.click(s.button('Move to trash')); }
  await s.click(s.button('Trash'));
  assert.match(s.text(), /Deleted after 30 days\./);
  await s.click(s.row('Ada'));
  assert.match(s.text(), /Deletes /);
  assert.equal(s.box(), null);
  assert.equal(s.calls.filter((call) => call.endsWith('/open')).length, 3, 'reading the trash changes nothing');
  await s.click(s.button('Restore'));
  assert.deepEqual(names(s), ['Grace Sample', 'Lin Placeholder']);
  await s.click(s.row('Grace'));
  await s.click(s.button('Delete forever'));
  assert.equal(document.activeElement, s.button('Cancel'), 'the safe choice has the focus');
  await s.click(s.button('Cancel'));
  assert.equal(document.activeElement, s.button('Delete forever'));
  assert.equal(names(s).length, 2);
  await s.click(s.button('Delete forever'));
  await s.click(s.button('Delete'));
  assert.deepEqual(names(s), ['Lin Placeholder']);
  await s.click(s.button('Empty trash'));
  await s.click(s.button('Delete'));
  assert.match(s.text(), /Trash is empty\./);
  await s.click(s.button('All'));
  assert.deepEqual(names(s), ['Ada Example']);
});

test('templates: write, turn on, copy, archive and delete, without showing code', async (t) => {
  const s = await full(t);
  await s.click(s.button('Templates'));
  assert.deepEqual(names(s), ['Visit', 'Hours']);
  await s.click(s.button('New template'));
  await s.type(s.field('Name'), 'Prices');
  assert.equal(s.host.querySelector('textarea'), null, 'no code');
  assert.match(s.frame().srcdoc, /Example Studio.*data-msgr-edit.*data-msgr-detail="first_name"/s, 'it starts in the company look');
  assert.equal(s.frame().getAttribute('sandbox'), 'allow-same-origin', 'no scripts, forms or pop-ups');
  await s.click(s.row('Visit'));
  await s.click(s.button('New template'));
  assert.equal(s.field('Name').value, 'Prices', 'unsaved words are kept');
  await s.click(s.button('Save'));
  assert.deepEqual(names(s), ['Visit', 'Hours', 'Prices']);
  assert.match(s.row('Prices').textContent, /Off/);
  await s.type(s.field('Status'), 'on');
  assert.deepEqual(names(s), ['Prices', 'Visit', 'Hours']);
  await s.click(s.button('Copy'));
  assert.match(s.row('Prices copy').textContent, /Off/);
  await s.type(s.field('Status'), 'archived');
  assert.match(s.row('Prices copy').textContent, /Archived/);
  await s.click(s.button('Delete'));
  assert.equal((await s.templates.listTemplates()).length, 4, 'it asks first');
  await s.click(s.host.querySelector('.msgr-confirm').lastElementChild);
  assert.deepEqual(names(s), ['Prices', 'Visit', 'Hours']);
});

test('an edited email is saved as text while it can be, and keeps its details', () => {
  const read = (html, format) => { const box = document.createElement('div'); box.setAttribute('data-msgr-edit', 'color:red'); box.innerHTML = html; return readEmail(box, format); };
  const name = '<span data-msgr-detail="first_name" contenteditable="false">Vorname</span>';
  assert.deepEqual(read(`<p style="margin:0">Hi ${name},</p><p>One<br>two&nbsp;</p><p><br></p>`, 'text'), { body: 'Hi {{first_name}},\n\nOne\ntwo', format: 'text' });
  assert.deepEqual(read(`<p>Hi <b>${name}</b> &amp; co</p>`, 'text'), { body: '<p>Hi <b>{{first_name}}</b> &amp; co</p>', format: 'html' });
  assert.deepEqual(read('<a href="https://example.com" data-msgr-was-href="{{website}}">x</a>', 'html').body, '<a href="{{website}}">x</a>');
  assert.deepEqual(read('<p>x</p>', 'page'), { body: '<body style="color:red"><p>x</p></body>', format: 'page' });
  assert.equal(read('<p><br></p>', 'html').body, '');
  assert.deepEqual(read(`<p>Hi ${name}\ufeff</p><p>${name}\ufeff, see you</p>`, 'text'), { body: 'Hi {{first_name}}\n\n{{first_name}}, see you', format: 'text' }, 'the place held for the cursor is not saved');
});

test('the link color a browser adds when a link is moved is not saved, and the owner\'s own is', () => {
  const read = (html, link = '#1f5c4d') => { const box = document.createElement('div'); if (link) box.setAttribute('data-msgr-link', link); box.innerHTML = html; return readEmail(box, 'html').body; };
  assert.equal(read('<a href="https://example.com" style="color: rgb(31, 92, 77);">x</a>'), '<a href="https://example.com">x</a>');
  assert.equal(read('<a href="https://example.com" style="font-size: 9px; color: rgb(31, 92, 77);"><span style="color: rgb(31, 92, 77);">x</span></a>'), '<a href="https://example.com" style="font-size: 9px;"><span>x</span></a>');
  for (const own of ['<a href="https://example.com" style="color: rgb(170, 0, 0);">x</a>', '<p style="color: rgb(31, 92, 77);">x</p>', '<a href="https://example.com" style="background-color:#eef2ef;color:#1f5c4d">x</a>', '<a href="https://example.com" style="color:#aa0000"><span style="color:#1f5c4d">x</span></a>',
    '<a href="https://example.com"><b style="color:#aa0000">x<i style="color:#1f5c4d">y</i></b></a>', '<a href="https://example.com" style="color:#1f5c4d;font-size:{{size}}">x</a>']) assert.equal(read(own), own);
  const kept = '<a href="https://example.com" style="color: rgb(31, 92, 77);">x</a>';
  assert.equal(read(kept, ''), kept, 'without a look there is nothing to add it back');
});

test('switched off, templates, quick replies and trash are not shown', async (t) => {
  const s = await site(t, { features: { replies: true } });
  await s.click(s.row('Ada'));
  for (const name of ['Templates', 'Template', 'Trash', 'Move to trash', 'Got it']) assert.equal(s.button(name), undefined, name);
});

test('the owner can send a template to themselves, saved or not', async (t) => {
  const s = await full(t, { testTo: 'owner@example.com' });
  await s.click(s.button('Templates'));
  await s.click(s.button('New template'));
  await s.click(s.button('Send a test to me'));
  assert.deepEqual([s.mail.length, s.mail[0].to], [1, 'owner@example.com']);
  assert.match(s.text(), /Sent to owner@example\.com\./);
  assert.equal((await s.templates.listTemplates()).length, 2, 'nothing was saved');
});

test('a template can be previewed before it is saved, and nothing typed is lost', async (t) => {
  const s = await full(t);
  await s.click(s.button('Templates'));
  await s.click(s.button('New template'));
  await s.type(s.field('Name'), 'Prices');
  await s.type(s.field('Subject'), 'Prices for {{first_name}}');
  const editing = s.frame();
  await s.click(s.button('Preview'));
  const shown = s.host.querySelector('.msgr-check iframe');
  assert.match(shown.srcdoc, /Example Studio.*Hi Sam,/s, 'the finished email, for a made-up person');
  assert.doesNotMatch(shown.srcdoc, /data-msgr-edit/);
  assert.equal(shown.getAttribute('sandbox'), '', 'nothing in it can run');
  assert.match(s.host.querySelector('.msgr-check').textContent, /Prices for Sam.*Sample details\.(?! Highlighted)/s);
  assert.equal(s.host.querySelector('.msgr-edit').hidden, true);
  assert.equal(document.activeElement.textContent, 'Preview');
  await s.click(s.button('Back to editing'));
  assert.equal(s.host.querySelector('.msgr-check'), null);
  assert.equal(s.host.querySelector('.msgr-edit').hidden, false);
  assert.equal(s.frame(), editing, 'the same frame, with the words in it');
  assert.deepEqual([s.field('Name').value, s.field('Subject').value], ['Prices', 'Prices for {{first_name}}']);
  assert.equal(document.activeElement, s.button('Preview'), 'the focus goes back');
  assert.deepEqual([s.mail.length, (await s.templates.listTemplates()).length], [0, 2], 'nothing was sent or saved');
});

test('without a company look a preview says so and gives the words room, on screen only', async (t) => {
  const open = async (look) => {
    const s = await full(t, { look, testTo: 'owner@example.com' });
    await s.click(s.button('Templates'));
    await s.click(s.button('New template'));
    const editing = s.frame().srcdoc;
    await s.click(s.button('Send a test to me'));
    await s.click(s.button('Preview'));
    return { editing, shown: s.host.querySelector('.msgr-check iframe').srcdoc, said: s.host.querySelector('.msgr-check').textContent, sent: s.mail[0].html };
  };
  for (const look of [() => null, { name: 'Example Studio', design: '{{message}}' }]) {
    const { editing, shown, said, sent } = await open(look);
    assert.match(editing, /html\{padding/);
    assert.match(shown, /html\{padding/);
    assert.match(said, /No company look is connected, so only the words show\./);
    assert.doesNotMatch(sent, /html\{padding/, 'the email itself stays as it is');
  }
  const { editing, shown, said } = await open(LOOK);
  assert.doesNotMatch(editing + shown, /html\{padding/);
  assert.doesNotMatch(said, /No company look/);
});

test('a template preview marks details the site does not know, and a failed one can be tried again', async (t) => {
  let down = false;
  const s = await full(t, { intercept: (_, path) => (down && path.endsWith('/templates/preview') ? refuse('Down for now.') : undefined) });
  await s.click(s.button('Templates'));
  await s.click(s.row('Visit'));
  down = true;
  await s.click(s.button('Preview'));
  assert.match(s.host.querySelector('.msgr-check [role=alert]').textContent, /Couldn’t show the preview\..*Down for now\./s);
  down = false;
  await s.click(s.button('Try again'));
  assert.match(s.host.querySelector('.msgr-check iframe').srcdoc, /see you <mark[^>]*>\[Visit day\]<\/mark>/);
  assert.match(s.host.querySelector('.msgr-check').textContent, /Highlighted details are asked for before sending\./);
});

test('icon buttons have a name, and show it on focus', async (t) => {
  const s = await full(t);
  await s.click(s.row('Ada'));
  for (const el of s.host.querySelectorAll('.gf-icon-btn')) assert.ok(el.getAttribute('aria-label'), el.outerHTML);
  const back = s.button('Back');
  await act(async () => { document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true })); back.focus(); });
  await settle();
  assert.equal(document.querySelector('[role="tooltip"]')?.textContent, 'Back');
});

/** Holds the answers that match until `go()`. */
function gate(match) {
  let go;
  const open = new Promise((resolve) => { go = resolve; });
  return { go: async () => { go(); await settle(); }, hold: (method, path) => (match(method, path) ? open : undefined) };
}

test('a preview that fails keeps what was filled in, and can be tried again', async (t) => {
  let down = false;
  const s = await full(t, { intercept: (_, path) => (down && path.endsWith('/preview') ? refuse('Down for now.') : undefined) });
  await s.click(s.row('Ada'));
  await s.click(s.tool('Template'));
  down = true;
  await s.type(s.field('Visit day'), 'Monday');
  await settle(500);
  assert.match(s.text(), /Down for now\./);
  assert.equal(s.field('Visit day').value, 'Monday');
  assert.ok(off(s.button('Send')));
  down = false;
  await s.click(s.button('Try again'));
  await settle(500);
  assert.equal(document.activeElement.tagName, 'H3', 'the focus stays in the email');
  assert.ok(!off(s.button('Send')));
  assert.doesNotMatch(s.text(), /Down for now/);
});

test('a late delete does not close the template opened since', async (t) => {
  const late = gate((method) => method === 'DELETE');
  const s = await full(t, { hold: late.hold });
  await s.click(s.button('Templates'));
  await s.click(s.row('Visit'));
  await s.click(s.button('Delete'));
  await s.click([...s.host.querySelectorAll('.msgr-confirm button')].at(-1));
  await s.click(s.row('Hours'));
  await late.go();
  assert.equal(s.field('Name').value, 'Hours');
  assert.deepEqual(names(s), ['Hours']);
});

test('a new template left while it saves is saved once', async (t) => {
  const late = gate((method, path) => method === 'POST' && path.endsWith('/templates'));
  const s = await full(t, { hold: late.hold });
  await s.click(s.button('Templates'));
  await s.click(s.button('New template'));
  await s.type(s.field('Name'), 'Once');
  await s.click(s.button('Save'));
  await s.click(s.row('Hours'));
  await s.click(s.button('New template'));
  await s.click(s.button('Save'));
  await late.go();
  assert.equal((await s.templates.listTemplates()).filter((row) => row.name === 'Once').length, 1);
  assert.match(s.text(), /Saved\./);
});

test('undo leaves someone else open, and a failed move to the trash is said after moving on', async (t) => {
  const late = gate((_, path) => path.includes('/restore'));
  let fail = false;
  const slow = gate((_, path) => fail && path.endsWith('/trash'));
  const s = await full(t, {
    hold: async (...call) => { await late.hold(...call); await slow.hold(...call); },
    intercept: (_, path) => (fail && path.endsWith('/trash') ? refuse('Not moved.') : undefined),
  });
  await s.click(s.row('Ada'));
  await s.click(s.button('Move to trash'));
  await s.click(s.button('Undo'));
  await s.click(s.row('Grace'));
  await late.go();
  assert.equal(s.host.querySelector('.msgr-title').textContent, 'Hours');
  fail = true;
  await s.click(s.button('Move to trash'));
  await s.click(s.row('Lin'));
  await slow.go();
  assert.match(s.host.querySelector('.msgr-notice').textContent, /Not moved\./);
});

test('a failed move and a sent test are said even after looking elsewhere', async (t) => {
  const late = gate((_, path) => path.endsWith('/trash') || path.endsWith('/test'));
  const s = await full(t, { testTo: 'owner@example.com', hold: late.hold, intercept: (_, path) => (path.endsWith('/trash') ? refuse('Not moved.') : undefined) });
  await s.click(s.row('Ada'));
  await s.click(s.button('Move to trash'));
  await s.click(s.button('Templates'));
  await s.click(s.row('Visit'));
  await s.click(s.button('Send a test to me'));
  await s.click(s.row('Hours'));
  await late.go();
  assert.doesNotMatch(s.text(), /Sent to/);
  await s.click(s.row('Visit'));
  assert.match(s.text(), /Sent to owner@example\.com\./);
  await s.click(s.button('All'));
  assert.match(s.host.querySelector('.msgr-notice').textContent, /Not moved\./);
});

// Drafts in the owner's mailbox (GemsForge/ui#215).
const draftCalls = (s) => s.calls.filter((call) => call.endsWith('/drafts')).length;

test('a typed reply is saved as a draft once, with a link, and still needs a reply', async (t) => {
  const box = createMemoryMail();
  const late = gate((_, path) => path.endsWith('/drafts'));
  const s = await full(t, { outgoing: box, hold: late.hold });
  await s.click(s.row('Ada'));
  assert.ok(off(s.button('Save draft')), 'nothing to save yet');
  await s.type(s.box(), 'Yes, two places.');
  s.button('Save draft').focus();
  await act(async () => { s.button('Save draft').click(); s.button('Save draft').click(); });
  await s.click(s.button('Send'));
  await s.click(s.button('Private note'));
  await late.go();
  assert.deepEqual([draftCalls(s), box.drafts.length, box.sent.length], [1, 1, 0]);
  assert.equal(s.box().value, '');
  const links = [...s.host.querySelectorAll('a[target="_blank"]')];
  assert.deepEqual(links.map((el) => [el.textContent, el.href, el.rel, Boolean(el.closest('.msgr-event'))]), [true, false].map((inHistory) => ['Open draft', 'https://mail.example.com/drafts/1', 'noopener noreferrer', inHistory]));
  assert.match(s.row('Ada').textContent, /Needs reply/);
  assert.equal(document.activeElement, s.button('Save draft'), 'the focus stays');
  await s.type(s.box(), 'More');
  assert.equal(s.host.querySelectorAll('a[target="_blank"]').length, 1, 'the history keeps the link');
});

test('a draft that fails keeps the text and says so, also after moving to someone else', async (t) => {
  let fail = true;
  const late = gate((_, path) => path.endsWith('/drafts'));
  const s = await full(t, { outgoing: createMemoryMail(), hold: late.hold, intercept: (_, path) => (fail && path.endsWith('/drafts') ? refuse('The draft wasn’t saved. Please try again.', 502) : undefined) });
  await s.click(s.row('Ada'));
  await s.type(s.box(), 'Yes.');
  await s.click(s.button('Save draft'));
  await s.click(s.row('Grace'));
  await s.type(s.box(), 'For Grace');
  await late.go();
  assert.equal(s.box().value, 'For Grace');
  assert.equal(s.host.querySelector('.msgr-box [role="alert"]'), null);
  assert.match(s.row('Ada').textContent, /Not saved/);
  await s.click(s.row('Ada'));
  assert.equal(s.box().value, 'Yes.');
  assert.match(s.host.querySelector('.msgr-box [role="alert"]').textContent, /wasn’t saved/);
  fail = false;
  await s.click(s.button('Save draft'));
  assert.match(s.host.querySelector('.msgr-box').textContent, /Draft saved\. Open draft/);
  assert.doesNotMatch(s.row('Ada').textContent, /Not saved/);
});

test('no answer to a draft never claims it was not saved', async (t) => {
  const s = await full(t, { outgoing: createMemoryMail(), intercept: (_, path) => { if (path.endsWith('/drafts')) throw new TypeError('network'); } });
  await s.click(s.row('Ada'));
  await s.type(s.box(), 'Yes.');
  await s.click(s.button('Save draft'));
  assert.match(s.host.querySelector('.msgr-box [role="alert"]').textContent, /Check your drafts/);
  assert.match(s.row('Ada').textContent, /No answer/);
  assert.doesNotMatch(s.row('Ada').textContent, /Not saved/);
});

test('a filled-in template is saved as a draft, and typed words are kept', async (t) => {
  const box = createMemoryMail();
  let fail = true;
  const s = await full(t, { outgoing: box, intercept: (_, path) => (fail && path.endsWith('/drafts') ? refuse('The draft wasn’t saved. Please try again.', 502) : undefined) });
  await s.click(s.row('Ada'));
  await s.type(s.box(), 'My own words');
  await s.click(s.tool('Template'));
  assert.ok(off(s.button('Save draft')), 'a detail is missing');
  await s.type(s.field('Visit day'), 'Monday');
  await settle(450);
  await s.click(s.button('Save draft'));
  assert.match(s.host.querySelector('[role="alert"]').textContent, /wasn’t saved/);
  assert.equal(s.field('Visit day').value, 'Monday');
  fail = false;
  await settle(450);
  await s.click(s.button('Save draft'));
  assert.match(box.drafts[0].html, /see you Monday/);
  assert.equal(box.sent.length, 0);
  assert.equal(s.box().value, 'My own words');
  assert.equal(document.activeElement, s.box());
  assert.match(s.text(), /Draft saved\. Open draft/);
});

test('Save draft is not shown for a quick reply, or where the mailbox can not do it', async (t) => {
  const s = await full(t, { outgoing: createMemoryMail() });
  await s.click(s.row('Ada'));
  await s.click(s.button('Got it'));
  assert.equal(s.button('Save draft'), undefined);
  const without = await full(t);
  await without.click(without.row('Ada'));
  assert.equal(without.button('Save draft'), undefined);
  await without.click(without.tool('Template'));
  assert.equal(without.button('Save draft'), undefined);
});

// New messages without reloading (GemsForge/ui#218). Scroll positions are checked in the browser by the NewMessages stories.
const SOON = { refreshSeconds: 0.05 };
const checks = (s) => s.calls.filter((call) => /^GET \/api\/messenger\/conversations(\?|$)/.test(call)).length;
const wrote = (s, name, text = 'One more thing.') => s.messenger.receive({ name, email: `${name.split(' ')[0].toLowerCase()}@example.com`, topic: 'News', text, channel: 'email' });
const heard = (s) => s.host.querySelector('[data-msgr-said]').textContent;
function visible(t, state) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state.now });
  t.after(() => delete document.visibilityState);
  return async (now) => { state.now = now; await act(async () => document.dispatchEvent(new window.Event('visibilitychange'))); await settle(); };
}

const FILES = { ...ON, attachments: true };
const pdf = (name, size = 2000) => { const all = new Uint8Array(size); all.set(new TextEncoder().encode('%PDF-1.4')); return Object.assign(new File([all], name, { type: 'application/pdf' }), { all }); };
/** Omar wrote with a file. `pick` chooses files as the computer's own window would. */
async function withFiles(t, over = {}) {
  const { mailbox, owner } = createMemoryMailbox();
  const mail = createMemoryMail();
  const s = await site(t, {
    mailbox, outgoing: mail, features: FILES, people: [],
    ready: async (messenger) => {
      await owner.receive({ name: 'Omar Testcase', email: 'omar@example.com', topic: 'Quote', at: minutesAgo(5) }, [{ name: 'sketch.pdf', bytes: pdf('').all }, { name: 'all.zip', bytes: new Uint8Array(12_000) }]);
      await messenger.sync();
    }, ...over,
  });
  await s.click(s.row('Omar'));
  const input = () => s.host.querySelector('input[type=file]');
  const pick = async (...files) => {
    Object.defineProperty(input(), 'files', { configurable: true, value: files });
    await act(async () => input().dispatchEvent(new window.Event('change', { bubbles: true })));
    await settle();
  };
  const attached = () => [...s.host.querySelectorAll('.msgr-files--attached li')].map((el) => el.textContent.trim());
  const until = async (check) => { for (let i = 0; i < 60 && !check(); i++) await settle(20); assert.ok(check(), check.toString()); };
  return { ...s, mail, owner, input, pick, attached, until };
}

test('files that came with a message are listed, and one is saved under its own name', async (t) => {
  const s = await withFiles(t);
  const list = s.host.querySelector('.msgr-timeline .msgr-files');
  assert.equal(list.getAttribute('aria-label'), 'Files');
  assert.deepEqual([...list.children].map((el) => el.textContent), ['Download sketch.pdf 2 kB', 'all.zip 12 kBOpen it in your mailbox.']);
  assert.equal(list.querySelectorAll('button').length, 1, 'only one of them can be opened here');
  const saved = [];
  const blobs = [];
  const [make, revoke, press] = [URL.createObjectURL, URL.revokeObjectURL, window.HTMLAnchorElement.prototype.click];
  URL.createObjectURL = (blob) => { blobs.push(blob); return 'blob:made-up'; };
  URL.revokeObjectURL = () => {};
  // The address is given up a minute later; the test doesn't wait for that.
  const wait = globalThis.setTimeout;
  globalThis.setTimeout = (work, ms, ...rest) => (ms === 60_000 ? 0 : wait(work, ms, ...rest));
  t.after(() => { globalThis.setTimeout = wait; });
  window.HTMLAnchorElement.prototype.click = function click() { saved.push([this.getAttribute('href'), this.download]); };
  t.after(() => { [URL.createObjectURL, URL.revokeObjectURL, window.HTMLAnchorElement.prototype.click] = [make, revoke, press]; });
  await s.click(s.button('Download sketch.pdf'));
  await s.until(() => saved.length === 1);
  assert.deepEqual(saved, [['blob:made-up', 'sketch.pdf']]);
  assert.deepEqual([blobs[0].type, blobs[0].size], ['application/octet-stream', 2000]);
  assert.equal(document.querySelector('a[download]'), null, 'nothing is left behind');
});

test('a file that can not be opened says why, beside it, and can be tried again', async (t) => {
  const s = await withFiles(t);
  await s.owner.goDown(true);
  await s.click(s.button('Download sketch.pdf'));
  await s.until(() => s.host.querySelector('.msgr-files [role="alert"]'));
  assert.equal(s.host.querySelector('.msgr-files [role="alert"]').textContent, 'The mailbox didn’t give the file. Please try again.');
  assert.ok(s.button('Download sketch.pdf'));
});

test('a sign-in page is never saved as the file', async (t) => {
  const s = await withFiles(t, { intercept: (_method, path) => (path.includes('/files/') ? new Response('<!doctype html>Sign in', { headers: { 'content-type': 'text/html' } }) : undefined) });
  const { createObjectURL } = URL;
  URL.createObjectURL = () => assert.fail('it was saved');
  t.after(() => { URL.createObjectURL = createObjectURL; });
  await s.click(s.button('Download sketch.pdf'));
  await s.until(() => s.host.querySelector('.msgr-files [role="alert"]'));
});

test('files are attached, removed and sent with the reply', async (t) => {
  const s = await withFiles(t);
  assert.match(s.input().accept, /^\.pdf,\.jpg,/);
  await s.type(s.box(), 'Here is the quote.');
  await s.pick(pdf('quote.pdf'), pdf('terms.pdf', 3000), pdf('extra.pdf'));
  assert.deepEqual(s.attached(), ['quote.pdf 2 kB', 'terms.pdf 3 kB', 'extra.pdf 2 kB']);
  assert.match(s.host.querySelector('.msgr-send [role="status"]').textContent, /Files attached: 3\./);
  await s.click(s.button('Remove terms.pdf'));
  assert.equal(document.activeElement, s.button('Remove extra.pdf'), 'the focus goes to the one that took its place');
  await s.click(s.button('Remove extra.pdf'));
  assert.equal(document.activeElement, s.button('Remove quote.pdf'));
  await s.click(s.button('Send'));
  await s.until(() => s.mail.sent.length === 1 && s.text().includes('Sent.'));
  assert.deepEqual(s.mail.sent[0].files.map(({ name, bytes }) => [name, bytes.length]), [['quote.pdf', 2000]]);
  assert.deepEqual(s.attached(), []);
  await s.until(() => s.host.querySelector('.msgr-said--mine .msgr-files')?.textContent === 'quote.pdf 2 kB');
  assert.equal(s.host.querySelector('.msgr-said--mine .msgr-files button'), null, 'what was sent is only named');
});

test('removing the last file gives the focus back to the button', async (t) => {
  const s = await withFiles(t);
  await s.pick(pdf('quote.pdf'));
  await s.click(s.button('Remove quote.pdf'));
  assert.equal(document.activeElement, s.button('Attach files'));
});

test('a file that can not go is refused at once, and the others are kept', async (t) => {
  const s = await withFiles(t, { settings: { maxFileBytes: 5000 } });
  await s.pick(pdf('quote.pdf'), new File(['MZ'], 'setup.pdf.exe'), new File([], 'empty.pdf'), pdf('large.pdf', 4000));
  assert.deepEqual(s.attached(), ['quote.pdf 2 kB']);
  const alert = s.host.querySelector('.msgr-box [role="alert"]').textContent;
  assert.match(alert, /Not attached: setup\.pdf\.exe\. Allowed: pdf, .*Not attached, because it is empty: empty\.pdf\..*Not attached: large\.pdf\. Files can be up to 5 kB in total\./);
});

test('a reply that fails keeps its files, also after a note and after looking at someone else', async (t) => {
  let fail = true;
  const s = await withFiles(t, { intercept: (_method, path) => (fail && path.endsWith('/replies') ? refuse('The email wasn’t sent. Please try again.', 502) : undefined) });
  await s.type(s.box(), 'Here is the quote.');
  await s.pick(pdf('quote.pdf'));
  await s.click(s.button('Send'));
  await s.until(() => s.host.querySelector('.msgr-box [role="alert"]'));
  assert.deepEqual([s.box().value, s.attached()], ['Here is the quote.', ['quote.pdf 2 kB']]);
  await s.type(s.box(), 'Ask about the price first.');
  await s.click(s.button('Private note'));
  await s.until(() => s.box().value === '');
  assert.deepEqual(s.attached(), ['quote.pdf 2 kB'], 'a note takes no files');
  await s.click(s.button('Back'));
  await s.click(s.row('Omar'));
  assert.deepEqual(s.attached(), ['quote.pdf 2 kB']);
  fail = false;
  await s.type(s.box(), 'Here it is.');
  await s.click(s.button('Preview'));
  await s.until(() => s.host.querySelector('.msgr-check .msgr-files')?.textContent === 'quote.pdf 2 kB');
  await s.until(() => !off(s.button('Send')));
  await s.click(s.button('Send'));
  await s.until(() => s.mail.sent.length === 1);
  assert.equal(s.mail.sent[0].files.length, 1);
});

test('with attachments off, or no way to send files, nothing about them is shown', async (t) => {
  const s = await withFiles(t, { features: ON });
  assert.deepEqual([s.input(), s.host.querySelector('.msgr-files'), s.button('Attach files')], [null, null, undefined]);
});

test('a new message appears by itself, is counted, and is announced once', async (t) => {
  const s = await site(t, { props: SOON });
  await wrote(s, 'Noor Newcomer');
  await settle(120);
  assert.deepEqual(names(s), ['Noor Newcomer', 'Ada Example', 'Grace Sample', 'Lin Placeholder']);
  assert.equal(s.button('New').textContent.trim(), 'New 4');
  assert.equal(heard(s), 'New messages');
  const region = s.host.querySelector('[data-msgr-said]').firstChild;
  await settle(150);
  assert.equal(s.host.querySelector('[data-msgr-said]').firstChild, region, 'not said again');
  await wrote(s, 'Grace Sample');
  await settle(120);
  assert.equal(names(s)[0], 'Grace Sample');
  assert.notEqual(s.host.querySelector('[data-msgr-said]').firstChild, region, 'the next one is said again');
});

test('while the list is in use its order stays, and New messages shows them', async (t) => {
  const s = await site(t, { props: SOON });
  await act(async () => s.row('Grace').focus());
  await wrote(s, 'Lin Newcomer');
  await wrote(s, 'Grace Sample', 'Are you there?');
  await settle(200);
  assert.deepEqual(names(s), ['Ada Example', 'Grace Sample', 'Lin Placeholder']);
  assert.match(s.row('Grace').textContent, /Are you there/, 'a row changes in place');
  assert.equal(document.activeElement, s.row('Grace'));
  await act(async () => s.button('New messages').focus());
  await s.click(s.button('New messages'));
  assert.deepEqual(names(s), ['Grace Sample', 'Lin Newcomer', 'Ada Example', 'Lin Placeholder']);
  assert.equal(s.button('New messages'), undefined);
  await settle();
  assert.ok(document.activeElement === s.rows()[0], 'the focus goes to the first one');
});

/** Makes every frame take this long, so a check for new messages always lands before the next one. */
function slowFrames(t, ms) {
  const { requestAnimationFrame, cancelAnimationFrame } = globalThis;
  t.after(() => Object.assign(globalThis, { requestAnimationFrame, cancelAnimationFrame }));
  globalThis.requestAnimationFrame = (run) => setTimeout(() => run(performance.now()), ms);
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
}

test('New messages moves the focus to the first one, also when a check changes the list first', async (t) => {
  const s = await site(t, { props: SOON });
  await act(async () => s.row('Grace').focus());
  await wrote(s, 'Lin Newcomer');
  await settle(200);
  await act(async () => s.button('New messages').focus());
  slowFrames(t, 150);
  const before = checks(s);
  await s.click(s.button('New messages'));
  assert.equal(document.activeElement, document.body, 'the button is gone, and the focus has not moved yet');
  await settle(500);
  assert.ok(checks(s) > before + 1, 'the list was checked meanwhile');
  assert.equal(names(s)[0], 'Lin Newcomer');
  assert.ok(document.activeElement === s.rows()[0], 'the focus goes to the first one');
});

test('New messages never takes the focus from where the owner went meanwhile', async (t) => {
  const s = await site(t, { props: SOON });
  await act(async () => s.row('Grace').focus());
  await wrote(s, 'Lin Newcomer');
  await settle(200);
  await act(async () => s.button('New messages').focus());
  slowFrames(t, 150);
  await s.click(s.button('New messages'));
  const search = s.host.querySelector('input[type="search"]');
  await act(async () => search.focus());
  await settle(500);
  assert.ok(document.activeElement === search, 'the search box keeps it');
  await act(async () => search.blur());
  await wrote(s, 'Ada Example', 'Later.');
  await settle(500);
  assert.equal(document.activeElement, document.body, 'and nothing moves it later');
});

test('a new message in the open conversation shows there, keeps unsent text, and stays New', async (t) => {
  const s = await site(t, { props: SOON });
  await s.click(s.row('Ada'));
  await s.type(s.box(), 'Half a sent');
  await act(async () => s.box().focus());
  const box = s.box();
  await wrote(s, 'Ada Example', 'Actually, three of us.');
  await settle(200);
  assert.match(s.host.querySelector('.msgr-timeline').textContent, /Actually, three of us/);
  assert.equal(s.box(), box);
  assert.equal(box.value, 'Half a sent');
  assert.equal(document.activeElement, box);
  assert.equal(s.host.querySelector('.msgr-head select').value, 'new');
  assert.equal(s.button('New').textContent.trim(), 'New 3');
  assert.equal(s.calls.filter((call) => call.endsWith('/open')).length, 1, 'nothing is marked as read by a check');
});

test('an open conversation that a filter hides is followed too', async (t) => {
  const s = await site(t, { props: SOON });
  await s.click(s.row('Ada'));
  await s.click(s.button('Needs reply'));
  assert.deepEqual(names(s), ['Ada Example']);
  await wrote(s, 'Ada Example', 'Still me.');
  await settle(200);
  assert.match(s.host.querySelector('.msgr-timeline').textContent, /Still me/);
  assert.match(s.row('Ada').textContent, /Still me/, 'its row stays until the list is loaded again');
});

test('a check that fails changes nothing, and checks slow down', async (t) => {
  let down = false;
  const s = await site(t, { props: SOON, intercept: (method) => (down && method === 'GET' ? refuse('Down for now.') : undefined) });
  await s.click(s.row('Ada'));
  down = true;
  const before = checks(s);
  await settle(900);
  assert.ok(checks(s) - before <= 5, `${checks(s) - before} checks while down`);
  assert.ok(checks(s) > before);
  assert.doesNotMatch(s.text(), /Down for now/);
  assert.equal(names(s).length, 3);
  await wrote(s, 'Noor Newcomer');
  down = false;
  await settle(600);
  assert.ok(s.button('New messages'), 'the row pressed before still has the focus');
});

test('an open conversation that fails to load again stays on screen and is tried again', async (t) => {
  let down = false;
  const s = await site(t, { props: SOON, intercept: (method, path) => (down && method === 'GET' && path.includes('/conversations/') ? refuse('Down for now.') : undefined) });
  await s.click(s.row('Ada'));
  down = true;
  await wrote(s, 'Ada Example', 'Hello again.');
  await settle(200);
  assert.ok(s.box());
  assert.doesNotMatch(s.text(), /Down for now/);
  down = false;
  await settle(200);
  assert.match(s.host.querySelector('.msgr-timeline').textContent, /Hello again/);
});

test('no checks while the page is hidden, and one on coming back', async (t) => {
  const state = { now: 'visible' };
  const show = visible(t, state);
  const s = await site(t, { props: { refreshSeconds: 0.2 } });
  await show('hidden');
  await wrote(s, 'Noor Newcomer');
  const before = checks(s);
  await settle(500);
  assert.equal(checks(s), before);
  await show('visible');
  assert.equal(checks(s), before + 1);
  assert.equal(names(s)[0], 'Noor Newcomer');
});

test('a slow check never undoes a newer change', async (t) => {
  const late = gate((method, path) => method === 'GET' && path.includes('open='));
  const s = await site(t, { props: { refreshSeconds: 0.3 }, hold: late.hold });
  await s.click(s.row('Ada'));
  await settle(400);
  assert.ok(s.calls.at(-1).includes('open='), 'a check is waiting');
  await s.click([...s.host.querySelectorAll('.msgr-actions button')].find((el) => el.getAttribute('aria-label') === 'Close'));
  await late.go();
  assert.match(s.row('Ada').textContent, /Closed/);
  assert.equal(s.host.querySelector('.msgr-head select').value, 'closed');
  assert.equal(s.button('Closed').textContent.trim(), 'Closed 1');
});

test('loaded pages stay loaded, and a row from a page not loaded is not called new', async (t) => {
  const people = Array.from({ length: 7 }, (_, i) => ({ name: `Person ${i}`, email: `p${i}@example.com`, text: 'Hello', channel: 'form', at: minutesAgo(i + 1) }));
  const s = await site(t, { people, props: SOON, settings: { pageSize: 3 } });
  await s.click(s.button('Show more'));
  await s.click(s.row('Person 0'));
  await s.click(s.button('Move to trash'));
  await settle(120);
  assert.deepEqual(names(s), [1, 2, 3, 4, 5].map((i) => `Person ${i}`));
  await wrote(s, 'Noor Newcomer');
  await settle(120);
  assert.deepEqual(names(s), ['Noor Newcomer', ...[1, 2, 3, 4].map((i) => `Person ${i}`)]);
  await s.click(s.button('Show more'));
  assert.deepEqual(names(s), ['Noor Newcomer', ...[1, 2, 3, 4, 5, 6].map((i) => `Person ${i}`)]);
});

test('checks can be turned off', async (t) => {
  const s = await site(t, { props: { refreshSeconds: 0 } });
  const before = checks(s);
  await settle(200);
  assert.equal(checks(s), before);
});

test('someone moved to the trash elsewhere joins it without being called new', async (t) => {
  const s = await site(t, { props: SOON });
  await s.click(s.button('Trash'));
  await s.store.setDeleted((await s.store.findMessages({ by: 'email', value: 'ada@example.com' }, { trashed: false })).map((row) => row.id), minutesAgo(0));
  await settle(200);
  assert.deepEqual(names(s), ['Ada Example']);
  assert.notEqual(heard(s), 'New messages');
});

const crowd = (count, name = 'Person', start = 1) => Array.from({ length: count }, (_, i) => ({ name: `${name} ${i}`, email: `${name.toLowerCase()}${i}@example.com`, text: 'Hello', channel: 'form', at: minutesAgo(start + i) }));
const allNames = async (s) => { while (s.button('Show more')) await s.click(s.button('Show more')); return names(s); };

test('more people than a page writing at once are all reachable', async (t) => {
  for (const [before, arriving] of [[7, 5], [2, 6]]) {
    const s = await site(t, { people: crowd(before, 'Person', 10), props: SOON, settings: { pageSize: 3 } });
    for (const person of crowd(arriving, 'Fresh')) await s.messenger.receive(person);
    await settle(150);
    assert.equal(new Set(await allNames(s)).size, before + arriving);
  }
});

test('in another order, someone on a later page who writes is shown and announced', async (t) => {
  const s = await site(t, { people: crowd(7), props: SOON, settings: { pageSize: 3 } });
  await s.click(s.button('Filters'));
  await s.type([...s.host.querySelectorAll('select')].find((el) => el.labels[0].textContent === 'Sort'), 'name');
  await s.click(s.button('Show more'));
  await wroteAs(s, 'Person 4', 'person4@example.com', 'Four again');
  await settle(150);
  assert.match(s.row('Person 4').textContent, /Four again/);
  assert.equal(heard(s), 'New messages');
  const said = s.host.querySelector('[data-msgr-said]').firstChild;
  await wroteAs(s, 'Zed Last', 'zed@example.com', 'Beyond what is loaded');
  await settle(150);
  assert.notEqual(s.host.querySelector('[data-msgr-said]').firstChild, said, 'said, although the row is not loaded');
  assert.equal(s.button('New').textContent.trim(), 'New 8');
});
const wroteAs = (s, name, email, text) => s.messenger.receive({ name, email, text, channel: 'form' });

test('only the owner’s own actions move the open conversation', async (t) => {
  const s = await site(t, { props: SOON, features: { ...ON, autoReplies: true }, autoRepliesOn: () => true });
  await s.click(s.row('Ada'));
  const box = s.host.querySelector('.msgr-timeline');
  // jsdom has no layout, so every message sits at 500.
  for (const el of box.querySelectorAll('[data-said]')) Object.defineProperty(el, 'offsetTop', { value: 500 });
  const top = Object.getOwnPropertyDescriptor(window.HTMLElement.prototype, 'offsetTop');
  Object.defineProperty(window.HTMLElement.prototype, 'offsetTop', { configurable: true, get: () => 500 });
  t.after(() => Object.defineProperty(window.HTMLElement.prototype, 'offsetTop', top));
  box.scrollTop = 40;
  await wrote(s, 'Ada Example', 'And one more.');
  assert.ok(await s.messenger.autoReply({ to: 'ada@example.com', text: 'We got it.' }));
  await settle(200);
  assert.match(box.textContent, /And one more.*We got it/);
  assert.equal(box.scrollTop, 40);
  await s.messenger.handle(new Request(`${ORIGIN}/api/messenger/conversations/email%3Aada%40example.com/status`, { method: 'PATCH', body: '{"status":"closed"}', headers: { origin: ORIGIN } }));
  await settle(200);
  assert.equal(s.host.querySelector('.msgr-head select').value, 'closed');
  assert.equal(box.scrollTop, 40, 'a change made elsewhere');
  await s.type(s.box(), 'Mine');
  await s.click(s.button('Private note'));
  assert.equal(box.scrollTop, 484);
});

test('new messages are announced outside the panes, also over the templates', async (t) => {
  const s = await full(t, { props: SOON });
  assert.equal(s.host.querySelector('[data-msgr-said]').closest('.msgr'), null);
  await s.click(s.button('Templates'));
  await wrote(s, 'Noor Newcomer');
  await settle(150);
  assert.equal(heard(s), 'New messages');
});

test('late counts after a move to the trash do not undo a newer check', async (t) => {
  let counts;
  let armed = false;
  const s = await site(t, { props: { refreshSeconds: 0.2 }, hold: (method, path) => {
    if (armed && method === 'GET' && path.endsWith('/conversations')) { armed = false; return new Promise((resolve) => { counts = resolve; }); }
  } });
  await s.click(s.row('Ada'));
  armed = true;
  await s.click(s.button('Move to trash'));
  await wrote(s, 'Noor Newcomer');
  await settle(350);
  assert.equal(s.button('New').textContent.trim(), 'New 3');
  await act(async () => counts());
  await settle(300);
  assert.equal(s.button('New').textContent.trim(), 'New 3');
});

test('a very long list still tells who wrote, and a page not loaded is not new', async (t) => {
  const s = await site(t, { people: [...crowd(2), { name: 'Ada', email: 'ada@example.com', text: 'Old', channel: 'form', at: minutesAgo(50) }], props: SOON, settings: { scanLimit: 3 } });
  await wroteAs(s, 'Ada', 'ada@example.com', 'New words');
  await settle(150);
  assert.equal(heard(s), 'New messages');
  const few = await site(t, { people: crowd(3), props: { refreshSeconds: 0.3 }, settings: { pageSize: 1 } });
  await few.click(few.row('Person 0'));
  await few.click(few.button('Move to trash'));
  await settle(400);
  assert.deepEqual(names(few), ['Person 1']);
  assert.notEqual(heard(few), 'New messages');
});

// Deleting one message (GemsForge/ui#216).
const TWICE = [
  { name: 'Ada Example', email: 'ada@example.com', topic: 'Workshop', text: 'Is there room?', channel: 'form', at: minutesAgo(50) },
  { name: 'Ada Example', email: 'ada@example.com', topic: 'Workshop', text: 'Sent by mistake', channel: 'email', at: minutesAgo(5), threadRef: 't1' },
  { name: 'Grace Sample', email: 'grace@example.com', topic: 'Hours', text: 'Open on Saturday?', channel: 'form', at: minutesAgo(10) },
];
const bins = (s, name = 'Move message to trash') => [...s.host.querySelectorAll('.msgr-timeline button')].filter((el) => el.getAttribute('aria-label') === name);
const talk = (s) => s.host.querySelector('.msgr-timeline').textContent;
const bar = (s) => s.host.querySelector('.msgr-talk .msgr-notice');
const moves = (s) => s.calls.filter((call) => call.includes('/messages/')).length;

test('one message goes to the trash once, the rest stays, and Undo brings it back', async (t) => {
  const s = await full(t, { people: TWICE });
  await s.click(s.row('Ada'));
  const [, second] = bins(s);
  second.focus();
  await act(async () => { second.click(); second.click(); bins(s)[0].click(); });
  await settle();
  assert.equal(moves(s), 1);
  assert.match(talk(s), /Is there room\?/);
  assert.doesNotMatch(talk(s), /Sent by mistake/);
  assert.match(bar(s).textContent, /Message moved to trash\. Your mailbox keeps its copy\./);
  assert.equal(document.activeElement, s.button('Undo'));
  assert.match(s.row('Ada').textContent, /Is there room\?/);
  assert.equal(s.button('Trash').textContent.trim(), 'Trash 1');
  await s.click(s.button('Undo'));
  assert.match(talk(s), /Sent by mistake/);
  assert.match(bar(s).textContent, /^Restored\.$/);
  assert.equal(document.activeElement, bar(s));
  assert.equal(s.button('Trash').textContent.trim(), 'Trash 0');
});

test('deleting the only message takes the conversation away, with Undo', async (t) => {
  const s = await full(t, { people: TWICE });
  await s.click(s.row('Grace'));
  await s.click(bins(s)[0]);
  assert.deepEqual(names(s), ['Ada Example']);
  assert.equal(document.activeElement, s.button('Undo'));
  await s.click(s.button('Undo'));
  assert.deepEqual(names(s), ['Ada Example', 'Grace Sample']);
});

test('in the trash, one of several messages can be restored', async (t) => {
  const s = await full(t, { people: TWICE });
  await s.click(s.row('Ada'));
  await s.click(s.button('Move to trash'));
  await s.click(s.button('Trash'));
  await s.click(s.row('Ada'));
  assert.equal(bins(s, 'Restore message').length, 2);
  await s.click(bins(s, 'Restore message')[0]);
  assert.match(bar(s).textContent, /Restored\./);
  assert.match(talk(s), /Sent by mistake/);
  assert.doesNotMatch(talk(s), /Is there room/);
  assert.equal(bins(s, 'Restore message').length, 0, 'the last one is restored from the header');
  await s.click(s.button('All'));
  assert.match(s.row('Ada').textContent, /Is there room/);
});

test('a message that could not be moved stays, and says so, also after moving on', async (t) => {
  const late = gate((_, path) => path.includes('/messages/'));
  const s = await full(t, { people: TWICE, hold: late.hold, intercept: (_, path) => (path.includes('/messages/') ? refuse('Not moved.') : undefined) });
  await s.click(s.row('Ada'));
  await s.type(s.box(), 'Typed');
  await s.click(bins(s)[1]);
  await s.click(s.row('Grace'));
  await late.go();
  assert.equal(bar(s), null, 'nothing is said on Grace');
  assert.match(s.host.querySelector('.msgr-inbox .msgr-notice').textContent, /Not moved\./);
  await s.click(s.row('Ada'));
  assert.equal(s.box().value, 'Typed');
  const again = bins(s)[1];
  again.focus();
  await s.click(again);
  assert.equal(bar(s).getAttribute('role'), 'alert');
  assert.match(talk(s), /Sent by mistake/);
  assert.equal(document.activeElement, bins(s)[1], 'the focus stays, to try again');
});

test('a late answer changes the row it belongs to, and leaves the open conversation alone', async (t) => {
  const late = gate((_, path) => path.includes('/messages/'));
  const s = await full(t, { people: TWICE, hold: late.hold });
  await s.click(s.row('Ada'));
  await s.click(bins(s)[1]);
  await s.click(s.row('Grace'));
  await s.click(s.row('Ada'));
  await s.click(bins(s)[0]);
  await s.click(s.row('Grace'));
  await late.go();
  assert.equal(moves(s), 1, 'still running, so not again');
  assert.equal(s.host.querySelector('.msgr-title').textContent, 'Hours');
  assert.equal(bar(s), null);
  assert.match(s.row('Ada').textContent, /Is there room/);
});

test('an Undo that fails can be tried again', async (t) => {
  let fail = true;
  const s = await full(t, { people: TWICE, intercept: (_, path) => (fail && path.endsWith('/restore') ? refuse('Not restored.') : undefined) });
  await s.click(s.row('Ada'));
  await s.click(bins(s)[1]);
  await s.click(s.button('Undo'));
  assert.match(bar(s).textContent, /Not restored\./);
  assert.doesNotMatch(talk(s), /Sent by mistake/);
  fail = false;
  await s.click(s.button('Undo'));
  assert.match(talk(s), /Sent by mistake/);
});

test('without the trash, a message has no button', async (t) => {
  const s = await site(t, { features: { replies: true } });
  await s.click(s.row('Ada'));
  assert.equal(bins(s).length, 0);
});

test('moving one message to the trash and back keeps the place, and a check never calls it new', async (t) => {
  const s = await full(t, { people: TWICE, props: SOON });
  await s.click(s.row('Ada'));
  const box = s.host.querySelector('.msgr-timeline');
  box.scrollTop = 40;
  await s.click(bins(s)[0]);
  await settle(150);
  assert.equal(box.scrollTop, 40);
  await s.click(s.button('Undo'));
  await settle(150);
  assert.equal(box.scrollTop, 40);
  assert.equal(bins(s).length, 2);
  assert.notEqual(heard(s), 'New messages');
  assert.equal(s.button('New messages'), undefined);
});

/** jsdom has no layout, so every message sits at 500. */
const tall = (t) => {
  const top = Object.getOwnPropertyDescriptor(window.HTMLElement.prototype, 'offsetTop');
  Object.defineProperty(window.HTMLElement.prototype, 'offsetTop', { configurable: true, get: () => 500 });
  t.after(() => Object.defineProperty(window.HTMLElement.prototype, 'offsetTop', top));
};
const again = (s, text) => s.messenger.receive({ name: 'Ada Example', email: 'ada@example.com', topic: 'Workshop', text, channel: 'form' });

test('moving a message never scrolls, also when that changes the status or someone just wrote', async (t) => {
  tall(t);
  const s = await full(t, { people: TWICE, props: SOON });
  await s.click(s.row('Ada'));
  const box = s.host.querySelector('.msgr-timeline');
  box.scrollTop = 40;
  await again(s, 'One more');
  await settle(150);
  await s.click(bins(s)[2]);
  assert.equal(box.scrollTop, 40, 'the last one, and New goes back to Needs reply');
  await s.click(s.button('Undo'));
  await settle(150);
  assert.equal(box.scrollTop, 40);
  assert.equal(bins(s).length, 3);

  const quiet = await full(t, { people: TWICE, props: { refreshSeconds: 0 } });
  await quiet.click(quiet.row('Ada'));
  const other = quiet.host.querySelector('.msgr-timeline');
  other.scrollTop = 40;
  await again(quiet, 'Just before');
  await quiet.click(bins(quiet)[0]);
  assert.equal(other.scrollTop, 40);
  assert.match(talk(quiet), /Just before/);
  assert.ok([...other.querySelectorAll('button')].some((el) => el.textContent === 'New messages'), 'the button shows what arrived');
  assert.equal(heard(quiet), 'New messages');
});

test('a message that arrives with my own reply is announced, and Undo is not', async (t) => {
  const s = await full(t, { people: TWICE, props: { refreshSeconds: 0 } });
  await s.click(s.row('Ada'));
  await s.click(bins(s)[1]);
  await s.click(s.button('Undo'));
  assert.notEqual(heard(s), 'New messages');
  await again(s, 'Wait, cancel that');
  await s.type(s.box(), 'Booked.');
  await s.click(s.button('Send'));
  assert.equal(heard(s), 'New messages');
});

test('a check while Undo is on its way does not call the message new', async (t) => {
  const late = gate((_, path) => path.endsWith('/restore'));
  const s = await full(t, { people: TWICE, props: SOON, hold: late.hold });
  await s.click(s.row('Ada'));
  await s.click(bins(s)[1]);
  await s.click(s.button('Undo'));
  await settle(150);
  await late.go();
  await settle(150);
  assert.match(talk(s), /Sent by mistake/);
  assert.notEqual(heard(s), 'New messages');
});

test('a message restored on another device shows, although Undo is still offered', async (t) => {
  const s = await full(t, { people: TWICE, props: SOON });
  await s.click(s.row('Ada'));
  await s.click(bins(s)[1]);
  assert.ok(s.button('Undo'));
  const [path] = s.calls.filter((call) => call.endsWith('/trash')).map((call) => call.split(' ')[1].replace(/trash$/, 'restore'));
  await s.messenger.handle(new Request(ORIGIN + path, { method: 'POST', body: '{}', headers: { origin: ORIGIN } }));
  await settle(200);
  assert.match(talk(s), /Sent by mistake/);
});

test('my reply scrolls into view, also when a check showed it before its answer came', async (t) => {
  tall(t);
  const late = gate((_, path) => path.endsWith('/replies'));
  const s = await full(t, { props: SOON, hold: late.hold });
  await s.click(s.row('Ada'));
  const box = s.host.querySelector('.msgr-timeline');
  box.scrollTop = 40;
  await s.type(s.box(), 'Booked.');
  await s.click(s.button('Send'));
  await settle(200);
  assert.match(box.textContent, /Booked\./);
  assert.equal(box.scrollTop, 40);
  await late.go();
  assert.equal(box.scrollTop, 484);
});

const THRICE = [...TWICE, { name: 'Ada Example', email: 'ada@example.com', topic: 'Workshop', text: 'One more thing', channel: 'form', at: minutesAgo(3) }];

test('a moved message leaves the screen at once, before the rest loads again', async (t) => {
  let slow = false;
  const late = gate((method, path) => slow && method === 'GET' && path.includes('email%3Aada'));
  const s = await full(t, { people: THRICE, hold: late.hold });
  await s.click(s.row('Ada'));
  slow = true;
  await s.click(bins(s)[1]);
  await s.click(bins(s)[1]);
  assert.equal(moves(s), 2);
  assert.doesNotMatch(talk(s), /Sent by mistake|One more thing/);
  assert.ok(document.activeElement === s.button('Undo'));
  slow = false;
  await late.go();
  assert.match(talk(s), /Is there room/);
  assert.doesNotMatch(talk(s), /Sent by mistake|One more thing/);
});

test('restoring one of three keeps the focus, and takes its button away at once', async (t) => {
  let slow = false;
  const late = gate((method, path) => slow && method === 'GET' && path.includes('email%3Aada'));
  const s = await full(t, { people: THRICE, hold: late.hold });
  await s.click(s.row('Ada'));
  await s.click(s.button('Move to trash'));
  await s.click(s.button('Trash'));
  await s.click(s.row('Ada'));
  slow = true;
  const first = bins(s, 'Restore message')[0];
  first.focus();
  await s.click(first);
  assert.equal(bins(s, 'Restore message').length, 2);
  assert.ok(document.activeElement === bar(s));
  slow = false;
  await late.go();
  assert.ok(document.activeElement === bar(s));
});

test('an only message that came by email says the mailbox keeps its copy', async (t) => {
  const s = await full(t, { people: [TWICE[1], TWICE[2]] });
  await s.click(s.row('Ada'));
  await s.click(bins(s)[0]);
  assert.match(s.host.querySelector('.msgr-inbox .msgr-notice').textContent, /Your mailbox keeps its copy\./);
});

test('a late answer about the open conversation does not change the counts in the trash', async (t) => {
  const late = gate((_, path) => path.includes('/messages/'));
  let down = false;
  const s = await full(t, { people: TWICE, hold: late.hold, intercept: (_, path) => (down && /\/conversations(\?|$)/.test(path) ? refuse('Down for now.') : undefined) });
  const first = (await s.store.findMessages({ by: 'email', value: 'ada@example.com' }, { trashed: false })).find((row) => row.text === 'Is there room?');
  await s.store.setStatus([first.id], 'replied');
  await s.click(s.row('Ada'));
  await s.click(bins(s)[1]);
  await s.click(s.button('Trash'));
  const counts = () => ['New', 'Needs reply', 'Replied', 'Trash'].map((name) => s.button(name).textContent.trim());
  const before = counts();
  down = true;
  await late.go();
  assert.deepEqual(counts(), before);
});

/** Holds the first answer that matches; later ones go through. */
function first(match) {
  let held = false;
  return gate((method, path) => !held && match(method, path) && (held = true));
}
const setSelect = (s, value) => act(async () => {
  const select = s.host.querySelector('.msgr-talk select');
  Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(select, value);
  select.dispatchEvent(new window.Event('change', { bubbles: true }));
});

test('a late status change does not bring a deleted message back', async (t) => {
  let changed = false;
  const loading = first((method, path) => changed && method === 'GET' && path.endsWith('email%3Aada%40example.com'));
  // The status is loaded before the message moves, and that answer arrives last.
  let trash;
  const ready = new Promise((resolve) => { trash = resolve; });
  const s = await full(t, { people: TWICE, intercept: (_, path) => (path.includes('/messages/') ? ready.then(() => undefined) : undefined), hold: loading.hold });
  await s.click(s.row('Ada'));
  await s.click(bins(s)[1]);
  changed = true;
  await setSelect(s, 'closed');
  await settle();
  trash();
  await settle();
  assert.doesNotMatch(talk(s), /Sent by mistake/);
  await loading.go();
  assert.doesNotMatch(talk(s), /Sent by mistake/);
  assert.match(s.row('Ada').textContent, /Is there room/);
});

test('the focus never jumps to Undo later, when the owner was typing', async (t) => {
  const late = gate((_, path) => path.includes('/messages/'));
  const s = await full(t, { people: TWICE, hold: late.hold });
  await s.click(s.row('Ada'));
  await s.click(bins(s)[1]);
  s.box().focus();
  await late.go();
  assert.ok(document.activeElement === s.box());
  s.box().blur();
  await setSelect(s, 'closed');
  await settle();
  assert.ok(document.activeElement !== s.button('Undo'));
});

test('a late answer about someone I left does not undo what a check brought', async (t) => {
  const late = first((method, path) => changed && method === 'GET' && path.endsWith('email%3Aada%40example.com'));
  let changed = false;
  const s = await full(t, { people: TWICE, props: { refreshSeconds: 0.25 }, hold: late.hold });
  await s.click(s.row('Ada'));
  changed = true;
  await setSelect(s, 'closed');
  await s.click(s.row('Grace'));
  await again(s, 'Reopened words');
  await settle(600);
  assert.match(s.row('Ada').textContent, /Reopened words/);
  await late.go();
  assert.match(s.row('Ada').textContent, /Reopened words/);
  assert.doesNotMatch(s.row('Ada').textContent, /Closed/);
});

test('a status changed just before I left still shows in the list', async (t) => {
  const late = first((method, path) => changed && method === 'GET' && path.endsWith('email%3Aada%40example.com'));
  let changed = false;
  const s = await full(t, { people: TWICE, props: { refreshSeconds: 0 }, hold: late.hold });
  await s.click(s.row('Ada'));
  changed = true;
  await setSelect(s, 'closed');
  await s.click(s.row('Grace'));
  await late.go();
  assert.match(s.row('Ada').textContent, /Closed/);
});

test('a check never pulls the focus to Undo later', async (t) => {
  const late = gate((_, path) => path.includes('/messages/'));
  const s = await full(t, { people: TWICE, props: SOON, hold: late.hold });
  await s.click(s.row('Ada'));
  await s.click(bins(s)[1]);
  await act(async () => s.host.querySelector('.msgr-timeline').focus());
  await late.go();
  await settle(100);
  await act(async () => document.activeElement.blur());
  await again(s, 'Brand new');
  await settle(250);
  assert.match(talk(s), /Brand new/);
  assert.ok(document.activeElement === document.body);
});

// An ended sign-in (GemsForge/ui#230).
/** A site whose sign-in the test can end and start again. */
const signedIn = async (t, options = {}) => {
  const now = { signIn: 'allowed' };
  const s = await site(t, { signIn: () => now.signIn, ...options, props: { refreshSeconds: 0.05, signInHref: '/sign-in', ...options.props } });
  return Object.assign(s, { now, alerts: () => [...s.host.querySelectorAll('[role="alert"]')].map((el) => el.textContent) });
};
// Two waits, because `act` shows what the first answer changed only when it ends.
const comesBack = async () => { await act(async () => document.dispatchEvent(new window.Event('visibilitychange'))); await settle(60); await settle(); };

test('an ended sign-in is said once, keeps everything, and goes away after signing in', async (t) => {
  const s = await signedIn(t);
  await s.click(s.row('Ada'));
  await s.type(s.box(), 'Half a reply');
  const timeline = s.host.querySelector('.msgr-timeline').textContent;
  s.now.signIn = 'signed-out';
  await settle(150);
  assert.deepEqual(s.alerts(), ['You’re signed out.']);
  const notice = s.host.querySelector('.msgr-access');
  assert.equal(notice.closest('.gf-list-detail'), null, 'outside both panes');
  const link = notice.querySelector('a');
  assert.deepEqual([link.getAttribute('href'), link.target, link.rel], ['/sign-in', '_blank', 'noopener noreferrer']);
  await settle(200);
  assert.equal(s.host.querySelector('.msgr-access'), notice, 'not said again');
  assert.equal(names(s).length, 3);
  assert.equal(s.box().value, 'Half a reply');
  assert.equal(s.host.querySelector('.msgr-timeline').textContent, timeline);

  await act(async () => { s.box().focus(); link.focus(); });
  await s.messenger.receive({ name: 'Noor Newcomer', email: 'noor@example.com', text: 'Hello', channel: 'form' });
  s.now.signIn = 'allowed';
  await comesBack();
  assert.deepEqual(s.alerts(), []);
  assert.equal(document.activeElement, s.box(), 'the focus returns to the reply');
  assert.equal(s.box().value, 'Half a reply');
  assert.match(s.text(), /Noor Newcomer|New messages/);
});

test('an account that may not read the messages gets its own words, also in the trash', async (t) => {
  const s = await signedIn(t);
  await s.click(s.button('Trash'));
  s.now.signIn = 'forbidden';
  await settle(150);
  assert.deepEqual(s.alerts(), ['This account can’t read these messages.']);
  assert.equal(s.host.querySelector('.msgr-access a, .msgr-access button'), null);
  s.now.signIn = 'allowed';
  await comesBack();
  assert.deepEqual(s.alerts(), []);
});

test('a trash that was turned off, a server error and no answer say nothing about the sign-in', async (t) => {
  let answer = () => undefined;
  const s = await signedIn(t, { intercept: (method, path) => (method === 'GET' ? answer(path) : undefined) });
  await s.click(s.button('Trash'));
  for (const next of [(path) => (path.includes('trash=1') ? refuse('This feature is not turned on for this site.', 403) : undefined), () => refuse('Broken'), () => { throw new Error('offline'); }]) {
    answer = next;
    await comesBack();
    await settle(100);
    assert.equal(s.host.querySelector('.msgr-access'), null);
  }
});

test('signed out from the start: only the notice, then the list by itself', async (t) => {
  for (const refreshSeconds of [0.05, 0]) {
    const now = { signIn: 'signed-out' };
    const s = await site(t, { signIn: () => now.signIn, props: { refreshSeconds, signInHref: '/sign-in' } });
    assert.equal(s.host.querySelectorAll('[role="alert"]').length, 1);
    assert.doesNotMatch(s.text(), /Couldn’t load/);
    now.signIn = 'allowed';
    await comesBack();
    assert.equal(names(s).length, 3, `with refreshSeconds ${refreshSeconds}`);
    assert.equal(s.host.querySelector('[role="alert"]'), null);
  }
});

test('a conversation and a list that failed while signed out load after signing in', async (t) => {
  const s = await signedIn(t);
  s.now.signIn = 'signed-out';
  await s.click(s.row('Grace'));
  assert.match(s.text(), /Couldn’t open this conversation/);
  await s.click(s.button('Needs reply'));
  await settle(100);
  s.now.signIn = 'allowed';
  await comesBack();
  assert.match(s.host.querySelector('.msgr-timeline').textContent, /Open on Saturday/);
  assert.doesNotMatch(s.text(), /Couldn’t/);
  assert.match(s.text(), /Nothing found/);
});

test('a reply refused by an ended sign-in shows the notice at once, also for an answer without JSON', async (t) => {
  const s = await signedIn(t, { props: { refreshSeconds: 0 }, intercept: (method, path) => (method === 'POST' && path.endsWith('/replies') ? new Response('no', { status: 401 }) : undefined) });
  await s.click(s.row('Ada'));
  await s.type(s.box(), 'Hello Ada');
  await s.click(s.button('Send'));
  assert.ok(s.host.querySelector('.msgr-access'));
  assert.equal(s.box().value, 'Hello Ada');
});

test('an answer asked for before the sign-in ended does not hide the notice', async (t) => {
  let late;
  const s = await signedIn(t, { props: { refreshSeconds: 0 }, hold: (method, path) => (late === undefined && path.endsWith('/open') ? new Promise((resolve) => { late = resolve; }) : undefined) });
  await act(async () => s.row('Ada').click());
  await settle();
  s.now.signIn = 'signed-out';
  await s.click(s.button('Closed'));
  assert.ok(s.host.querySelector('.msgr-access'));
  s.now.signIn = 'signed-out';
  await act(async () => late());
  await settle();
  assert.ok(s.host.querySelector('.msgr-access'));
});

test('without a sign-in page the page can be reloaded, and it asks first when text would be lost', async (t) => {
  const s = await signedIn(t, { props: { signInHref: undefined } });
  await s.click(s.row('Ada'));
  await s.type(s.box(), 'Half a reply');
  await s.click(s.row('Grace'));
  s.now.signIn = 'signed-out';
  await settle(150);
  await s.click(s.button('Reload page'));
  assert.match(s.host.querySelector('.msgr-access').textContent, /Unsent text will be lost\./);
  assert.equal(document.activeElement.textContent, 'Cancel');
  await s.click(s.button('Cancel'));
  assert.ok(s.button('Reload page'));

  // jsdom can't reload, and says so: that is the sign that nothing was asked.
  const none = await signedIn(t, { props: { signInHref: undefined } });
  none.now.signIn = 'signed-out';
  await settle(150);
  await none.click(none.button('Reload page'));
  assert.doesNotMatch(none.text(), /Unsent text/);
});

test('a list that failed while signed out comes back, whichever answer shows the sign-in is back', async (t) => {
  const s = await signedIn(t, { props: { refreshSeconds: 0 } });
  await s.click(s.row('Ada'));
  await s.type(s.box(), 'Booked.');
  s.now.signIn = 'signed-out';
  await s.click(s.button('Needs reply'));
  assert.equal(names(s).length, 0);
  s.now.signIn = 'allowed';
  await s.click(s.button('Send'));
  await settle(60);
  assert.deepEqual(s.alerts(), []);
  assert.doesNotMatch(s.text(), /Couldn’t load|Loading/);
});

test('templates chosen while signed out show only the notice, then load', async (t) => {
  const now = { signIn: 'allowed' };
  const s = await full(t, { signIn: () => now.signIn, props: { refreshSeconds: 0.05 } });
  now.signIn = 'signed-out';
  await s.click(s.button('Templates'));
  assert.equal(s.host.querySelectorAll('[role="alert"]').length, 1);
  assert.doesNotMatch(s.text(), /Couldn’t load templates/);
  now.signIn = 'allowed';
  await comesBack();
  assert.equal(s.host.querySelector('[role="alert"]'), null);
  assert.ok(s.host.querySelector('.msgr-inbox [role="row"]'));
});

test('New messages pressed while signed out keeps the rows', async (t) => {
  const s = await signedIn(t);
  await act(async () => s.row('Ada').focus());
  await s.messenger.receive({ name: 'Noor Newcomer', email: 'noor@example.com', text: 'Hello', channel: 'form' });
  await settle(150);
  s.now.signIn = 'signed-out';
  await s.click(s.button('New messages'));
  assert.equal(names(s).length, 3);
  assert.deepEqual(s.alerts(), ['You’re signed out.']);
  await s.click(s.button('Closed'));
  assert.equal(names(s).length, 0);
  await s.click(s.button('All'));
  assert.equal(names(s).length, 3, 'back to the list that is still here');
});

test('the focus is never lost with the notice', async (t) => {
  const s = await signedIn(t);
  await s.click(s.button('Trash'));
  s.now.signIn = 'signed-out';
  await settle(150);
  await act(async () => { document.activeElement.blur(); s.host.querySelector('.msgr-access a').focus(); });
  s.now.signIn = 'forbidden';
  await comesBack();
  assert.deepEqual(s.alerts(), ['This account can’t read these messages.']);
  assert.notEqual(document.activeElement, document.body);
});

test('moving a message without a sign-in keeps the conversation and everything typed in it', async (t) => {
  for (const [signIn, notice] of [['signed-out', 'You’re signed out.'], ['forbidden', 'This account can’t read these messages.']]) {
    const now = { signIn: 'allowed' };
    const s = await full(t, { people: TWICE, signIn: () => now.signIn, props: { refreshSeconds: 0.3 } });
    await s.click(s.row('Ada'));
    await s.type(s.box(), 'Half a reply');
    await s.click(s.button('Add next action'));
    const next = [...s.host.querySelectorAll('.msgr-talk input')].find((el) => el !== s.box());
    await s.type(next, 'Call Ada');
    now.signIn = signIn;
    await s.click(bins(s)[1]);
    await settle(500);
    assert.match(s.host.querySelector('.msgr-access').textContent, new RegExp(notice));
    assert.match(talk(s), /Sent by mistake/);
    assert.equal(s.box().value, 'Half a reply');
    now.signIn = 'allowed';
    await comesBack();
    assert.equal(s.host.querySelector('.msgr-access'), null);
    assert.ok(next.isConnected && next.value === 'Call Ada', signIn);
    assert.equal(s.box().value, 'Half a reply');
  }
});

/** A site whose inbox is connected, with two labels. Grace came by email. */
async function labeled(t, over = {}) {
  const { mailbox, owner } = createMemoryMailbox();
  const [invoices, family] = [await owner.addLabel('Invoices'), await owner.addLabel('Family')];
  const ref = await owner.receive({ name: 'Grace Sample', email: 'grace@example.com', topic: 'Hours', at: minutesAgo(10), labels: [invoices.id] });
  const s = await site(t, { mailbox, features: { ...ON, labels: true }, people: [{ name: 'Ada Example', email: 'ada@example.com', topic: 'Workshop', text: 'Is there room?', channel: 'form', at: minutesAgo(5) }], ready: (messenger) => messenger.sync(), ...over });
  const boxFor = (name) => [...s.host.querySelectorAll('.msgr-picker label')].find((el) => el.textContent === name)?.querySelector('input');
  const chips = () => [...s.host.querySelectorAll('.msgr-labels .msgr-label')].map((el) => el.textContent);
  return { ...s, owner, mailbox, invoices, family, ref, boxFor, chips, find: () => s.host.querySelector('.msgr-picker input:not([type=checkbox])') };
}

test('labels show on the row and the conversation, and a checkbox changes them in the mailbox too', async (t) => {
  const s = await labeled(t);
  assert.match(s.row('Grace').getAttribute('aria-label'), /Labels: Invoices/);
  await s.click(s.row('Grace'));
  assert.deepEqual(s.chips(), ['Invoices']);
  await s.click(s.button('Labels'));
  assert.equal(document.activeElement, s.find());
  assert.deepEqual([s.boxFor('Invoices').checked, s.boxFor('Family').checked], [true, false]);
  await s.click(s.boxFor('Family'));
  await s.click(s.boxFor('Invoices'));
  assert.deepEqual([s.chips(), await s.owner.labelsOf(s.ref)], [['Family'], [s.family.id]]);
  assert.match(s.row('Grace').getAttribute('aria-label'), /Labels: Family/);
  await s.click(s.button('Done'));
  assert.equal(s.find(), null);
  assert.equal(document.activeElement, s.button('Labels'));
});

test('a new label is made and put on a contact-form message, and Enter picks one by its name', async (t) => {
  const s = await labeled(t);
  await s.click(s.row('Ada'));
  await s.click(s.button('Labels'));
  await s.type(s.find(), 'fam');
  assert.equal(s.boxFor('Invoices'), undefined, 'only what matches');
  await s.type(s.find(), 'Website');
  await s.click(s.button('Create “Website”'));
  assert.deepEqual([s.chips(), s.find().value, s.boxFor('Website').checked], [['Website'], '', true]);
  assert.equal(document.activeElement, s.find());
  await s.type(s.find(), ' FAMILY ');
  assert.equal(s.button('Create'), undefined);
  await act(async () => s.find().form.requestSubmit());
  await settle();
  assert.deepEqual(s.chips(), ['Family', 'Website']);
});

test('a label that was not changed goes back, says so, and can be tried again', async (t) => {
  const s = await labeled(t);
  await s.click(s.row('Grace'));
  await s.click(s.button('Labels'));
  await s.owner.goDown(true);
  await s.click(s.boxFor('Family'));
  assert.equal(s.boxFor('Family').checked, false);
  assert.match(s.host.querySelector('[role="alert"]').textContent, /wasn’t changed/);
  await s.type(s.find(), 'Website');
  await s.click(s.button('Create'));
  assert.match(s.host.querySelector('[role="alert"]').textContent, /wasn’t added/);
  await s.owner.goDown(false);
  s.button('Try again').focus();
  await s.click(s.button('Try again'));
  assert.equal(s.host.querySelector('[role="alert"]'), null);
  assert.deepEqual(s.chips(), ['Family', 'Invoices', 'Website']);
  assert.equal(document.activeElement, s.find(), 'the focus is not lost with the button');
});

test('filters by label, and a label changed in the mailbox shows by itself', async (t) => {
  const s = await labeled(t, { props: { refreshSeconds: 0.05 } });
  await s.click(s.row('Grace'));
  await s.owner.renameLabel(s.invoices.id, 'Bills');
  await s.owner.changeLabels(s.ref, { add: [s.family.id] });
  await s.messenger.sync();
  await settle(200);
  assert.deepEqual(s.chips(), ['Bills', 'Family']);
  await s.click(s.button('Filters'));
  const select = document.getElementById([...s.host.querySelectorAll('label')].find((el) => el.textContent === 'Labels').htmlFor);
  await s.type(select, s.family.id);
  assert.deepEqual(names(s), ['Grace Sample']);
  assert.match(s.button('Filters').textContent, /\(1\)/);
  await s.owner.deleteLabel(s.family.id);
  await s.messenger.sync();
  await settle(200);
  assert.equal(select.selectedOptions[0].textContent, 'Deleted label');
});

test('labels that are off are not shown', async (t) => {
  const s = await labeled(t, { features: ON });
  await s.click(s.row('Grace'));
  assert.deepEqual([s.button('Labels'), s.chips()], [undefined, []]);
});

test('what is ticked while another label is being saved is saved next', async (t) => {
  const s = await labeled(t, { hold: (method, path) => (path.endsWith('/labels') ? new Promise((done) => setTimeout(done, 60)) : undefined) });
  await s.click(s.row('Grace'));
  await s.click(s.button('Labels'));
  await act(async () => s.boxFor('Family').click());
  await act(async () => s.boxFor('Invoices').click());
  assert.deepEqual([s.boxFor('Invoices').checked, s.boxFor('Family').checked], [false, true], 'both show at once');
  await settle(250);
  assert.deepEqual([s.chips(), await s.owner.labelsOf(s.ref)], [['Family'], [s.family.id]]);
});

test('a label that failed after the owner went to someone else says so, and can be tried again there', async (t) => {
  let release;
  const s = await labeled(t, { hold: (method, path) => (path.endsWith('/labels') && !release ? new Promise((done) => { release = done; }) : undefined) });
  await s.click(s.row('Grace'));
  await s.click(s.button('Labels'));
  await s.owner.goDown(true);
  await act(async () => s.boxFor('Family').click());
  await s.click(s.row('Ada'));
  await act(async () => release());
  await settle();
  assert.match(s.host.querySelector('.msgr-notice').textContent, /wasn’t changed/);
  assert.match(s.row('Grace').getAttribute('aria-label'), /Label not changed/);
  assert.equal(s.host.querySelector('.msgr-talk [role="alert"]'), null, 'not on Ada');
  await s.owner.goDown(false);
  await s.click(s.row('Grace'));
  await s.click(s.button('Try again'));
  assert.deepEqual(s.chips(), ['Family', 'Invoices']);
  assert.doesNotMatch(s.row('Grace').getAttribute('aria-label'), /Label not changed/);
});

test('a label that is gone is not offered again', async (t) => {
  const s = await labeled(t);
  await s.click(s.row('Grace'));
  await s.click(s.button('Labels'));
  await s.owner.deleteLabel(s.family.id);
  await s.click(s.boxFor('Family'));
  assert.match(s.host.querySelector('.msgr-talk [role="alert"]').textContent, /no longer exists/);
  assert.deepEqual([s.button('Try again'), s.boxFor('Family')], [undefined, undefined]);
});

test('each label keeps a color of its own', async (t) => {
  const s = await labeled(t);
  await s.click(s.row('Grace'));
  await s.click(s.button('Labels'));
  const hue = (el) => el.querySelector('.msgr-label__icon').getAttribute('data-hue');
  const [invoices, family] = ['Invoices', 'Family'].map((name) => hue(s.boxFor(name).closest('label')));
  assert.notEqual(invoices, family);
  assert.equal(hue(s.host.querySelector('.msgr-labels .msgr-label')), invoices, 'the same everywhere');
});

test('each list and each status has its own picture beside its name', async (t) => {
  const s = await labeled(t);
  const views = [...s.host.querySelectorAll('.msgr-view')];
  const drawn = views.map((view) => view.querySelector('svg[aria-hidden="true"] path').getAttribute('d'));
  assert.equal(new Set(drawn).size, views.length);
  assert.ok(views.every((view) => /[a-z]/i.test(view.textContent)));
  assert.ok(s.row('Grace').querySelector('.gf-badge svg[aria-hidden="true"]'));
});

test('two label changes that both fail are both offered again', async (t) => {
  const s = await labeled(t);
  await s.click(s.row('Grace'));
  await s.click(s.button('Labels'));
  await s.owner.goDown(true);
  await s.click(s.boxFor('Family'));
  await s.click(s.boxFor('Invoices'));
  await s.owner.goDown(false);
  await s.click(s.button('Try again'));
  assert.deepEqual([s.chips(), s.button('Try again')], [['Family'], undefined]);
});

test('a label that worked does not hide one that failed', async (t) => {
  const s = await labeled(t);
  await s.click(s.row('Grace'));
  await s.click(s.button('Labels'));
  await s.owner.goDown(true);
  await s.click(s.boxFor('Family'));
  await s.owner.goDown(false);
  await s.click(s.boxFor('Invoices'));
  assert.ok(s.button('Try again'), 'Family is still not saved');
  await s.click(s.button('Try again'));
  assert.deepEqual(s.chips(), ['Family']);
});

test('an answer from before a label change does not bring the old labels back', async (t) => {
  let release;
  const s = await labeled(t, { hold: (method, path) => (method === 'GET' && /conversations\/[^/?]+/.test(path) && !release ? new Promise((done) => { release = done; }) : undefined) });
  await s.click(s.row('Grace'));
  await s.click(s.button('Labels'));
  await s.click(s.boxFor('Family'));
  await act(async () => release());
  await settle();
  assert.deepEqual(s.chips(), ['Family', 'Invoices']);
});

test('labels whose ids count up never have the color of the one before', () => {
  for (let i = 1; i < 1200; i++) assert.notEqual(hueOf(`Label_${i}`), hueOf(`Label_${i + 1}`), String(i));
});

test('a label that failed can be dismissed, and is not made after all', async (t) => {
  const s = await labeled(t);
  await s.click(s.row('Grace'));
  await s.click(s.button('Labels'));
  await s.owner.goDown(true);
  await s.type(s.find(), 'Websit');
  await s.click(s.button('Create'));
  await s.owner.goDown(false);
  s.button('Dismiss').focus();
  await s.click(s.button('Dismiss'));
  assert.equal(s.host.querySelector('.msgr-talk [role="alert"]'), null);
  assert.doesNotMatch(s.row('Grace').getAttribute('aria-label'), /Label not changed/);
  assert.equal(document.activeElement, s.find());
  assert.ok(!(await s.mailbox.listLabels()).some(({ name }) => name === 'Websit'));
});

const MANY = { ...ON, batch: true };
/** A site with batches and shortcuts on. `press` types a key where the focus is; `focused` is the row that has it. */
async function many(t, over = {}, open = site) {
  const kept = new Map();
  globalThis.localStorage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) };
  t.after(() => { delete globalThis.localStorage; });
  const s = await open(t, { features: MANY, ...over });
  const tick = (name) => s.click(s.row(name).querySelector('.msgr-pick input'));
  const press = async (key, init = {}, at = document.activeElement ?? document.body) => {
    let event;
    await act(async () => { event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true, ...init }); at.dispatchEvent(event); });
    await settle(50);
    return event;
  };
  const focused = () => document.activeElement.closest('[role="row"]')?.querySelector('.msgr-row__name').textContent;
  const picked = () => s.rows().filter((el) => el.getAttribute('aria-selected') === 'true').map((el) => el.querySelector('.msgr-row__name').textContent);
  const bar = () => s.host.querySelector('.msgr-batch');
  const inBar = (name) => [...bar().querySelectorAll('button')].find((el) => el.getAttribute('aria-label') === name);
  const notice = () => s.host.querySelector('.msgr-inbox .msgr-notice');
  const goTo = (name) => act(async () => s.row(name).focus());
  return { ...s, tick, press, focused, picked, bar, inBar, notice, goTo };
}
const batches = (s) => s.calls.filter((call) => call.endsWith('/batch'));

test('selecting shows how many, and Close changes them all with one Undo', async (t) => {
  const s = await many(t);
  assert.match(s.bar().textContent, /Select all/);
  await s.tick('Ada');
  await s.tick('Grace');
  assert.deepEqual(s.picked(), ['Ada Example', 'Grace Sample']);
  assert.match(s.bar().textContent, /2 selected/);
  assert.ok(!s.host.querySelector('.msgr-talk'), 'selecting opens nobody');
  s.inBar('Close').focus();
  await s.click(s.inBar('Close'));
  assert.equal(batches(s).length, 1);
  assert.match(s.row('Ada').textContent + s.row('Grace').textContent, /Closed.*Closed/);
  assert.deepEqual([s.button('New').textContent.trim(), s.button('Closed').textContent.trim()], ['New 1', 'Closed 2']);
  assert.deepEqual(s.picked(), []);
  assert.match(s.notice().textContent, /^2 closed\./);
  assert.ok(document.activeElement === s.button('Undo'));
  await s.click(s.button('Undo'));
  assert.match(s.notice().textContent, /^Undone\.$/);
  assert.equal(s.button('New').textContent.trim(), 'New 3');
  assert.ok(document.activeElement === s.notice());
});

test('Select all, Trash and Undo', async (t) => {
  const s = await many(t);
  await s.click(s.row('Ada').querySelector('.msgr-row__name'));
  assert.ok(s.host.querySelector('.msgr-talk'));
  await s.click(s.bar().querySelector('input'));
  assert.match(s.bar().textContent, /3 selected/);
  await s.click(s.inBar('Move to trash'));
  assert.deepEqual([names(s), Boolean(s.host.querySelector('.msgr-talk'))], [[], false]);
  assert.match(s.notice().textContent, /3 moved to trash/);
  assert.ok(document.activeElement === s.button('Undo'));
  await s.click(s.button('Undo'));
  assert.equal(names(s).length, 3);
  await s.click(s.button('Trash'));
  assert.ok(!s.bar(), 'nothing can be selected in the trash');
});

test('a batch that failed for someone names them, keeps them selected, and undoes the rest', async (t) => {
  const s = await many(t, { ready: async () => {} });
  const { setStatus } = s.store;
  const [grace] = await s.store.findMessages({ by: 'email', value: 'grace@example.com' }, { trashed: false });
  s.store.setStatus = async (ids, status) => { if (ids.includes(grace.id) && status === 'closed') throw new Error('down'); return setStatus(ids, status); };
  await s.click(s.bar().querySelector('input'));
  await s.click(s.inBar('Close'));
  assert.match(s.notice().textContent, /^2 closed\. Not changed: Grace Sample\. Something went wrong/);
  assert.ok(s.notice().dataset.failed);
  assert.deepEqual(s.picked(), ['Grace Sample']);
  assert.match(s.row('Grace').textContent, /New/);
  await s.click(s.button('Undo'));
  assert.equal(s.button('New').textContent.trim(), 'New 3');
});

test('no answer to a batch never says it did not work, and loads the list again', async (t) => {
  const s = await many(t, { hold: async (_method, path) => { if (path.endsWith('/batch')) throw new Error('offline'); } });
  await s.tick('Ada');
  await s.click(s.inBar('Close'));
  assert.match(s.notice().textContent, /^No answer from the site\. Check these: Ada Example\.$/);
  assert.match(s.row('Ada').textContent, /Closed/, 'it had worked');
});

test('what a filter hides is no longer selected, also when it comes back', async (t) => {
  const s = await many(t);
  await s.click(s.bar().querySelector('input'));
  const search = s.host.querySelector('input[type="search"]');
  await s.type(search, 'saturday');
  await settle(300);
  assert.match(s.bar().textContent, /1 selected/);
  await s.type(search, '');
  await settle(300);
  assert.deepEqual([names(s).length, s.picked()], [3, ['Grace Sample']]);
  await s.click(s.inBar('Close'));
  assert.deepEqual((await s.store.listMessages({ trashed: false, limit: 9 })).filter((row) => row.status === 'closed').map((row) => row.name), ['Grace Sample']);
});

test('labels for several are saved together, with one Undo', async (t) => {
  const s = await many(t, { features: { ...MANY, labels: true } }, labeled);
  await s.click(s.bar().querySelector('input'));
  await s.click(s.inBar('Labels'));
  assert.ok(document.activeElement === s.find());
  assert.deepEqual([s.boxFor('Invoices').checked, s.boxFor('Invoices').indeterminate, s.boxFor('Family').indeterminate], [false, true, false], 'only Grace has Invoices');
  await s.click(s.boxFor('Invoices'));
  await s.click(s.boxFor('Family'));
  await s.type(s.find(), 'Website');
  await s.click(s.button('Create “Website”'));
  assert.equal(batches(s).length, 0, 'nothing is saved before Apply');
  await s.click(s.button('Apply'));
  assert.equal(batches(s).length, 1);
  assert.ok(document.activeElement === s.inBar('Labels'));
  for (const name of ['Ada', 'Grace']) assert.match(s.row(name).getAttribute('aria-label'), /Labels: Family, Invoices, Website/);
  assert.match(s.notice().textContent, /Labels changed on 2\./);
  assert.equal(s.picked().length, 2, 'they stay selected');
  await s.click(s.button('Undo'));
  assert.match(s.row('Grace').getAttribute('aria-label'), /Labels: Invoices/);
  assert.doesNotMatch(s.row('Ada').getAttribute('aria-label'), /Labels:/);
  assert.deepEqual(await s.owner.labelsOf(s.ref), [s.invoices.id]);
});

test('J and K move, X selects, E closes and # trashes, each on the row with the focus', async (t) => {
  const s = await many(t);
  const event = await s.press('j', {}, document.body);
  assert.ok(event.defaultPrevented);
  assert.equal(s.focused(), 'Ada Example');
  await s.press('J');
  assert.equal(s.focused(), 'Grace Sample');
  await s.press('k');
  await s.press('k');
  assert.equal(s.focused(), 'Ada Example', 'it stops at the first');
  await s.press('e');
  assert.match(s.row('Ada').textContent, /Closed/);
  assert.equal(s.focused(), 'Ada Example');
  await s.press('#');
  assert.deepEqual([names(s), s.focused()], [['Grace Sample', 'Lin Placeholder'], 'Grace Sample'], 'on to the next one');
  assert.match(s.notice().textContent, /1 moved to trash/);
  await s.press('x');
  await s.press('j');
  await s.press('x');
  assert.deepEqual(s.picked(), ['Grace Sample', 'Lin Placeholder']);
  await s.press('x');
  await s.press('e');
  assert.match(s.row('Grace').textContent, /Closed/);
  assert.match(s.row('Lin').textContent, /New/, 'only the selected ones');
  assert.deepEqual(s.picked(), []);
});

test('closing one after the other faster than the site answers loses none, and twice is once', async (t) => {
  const s = await many(t, { hold: (_method, path) => (path.endsWith('/batch') ? new Promise((resolve) => setTimeout(resolve, 60)) : undefined) });
  await s.goTo('Ada');
  const key = (name) => document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
  await act(async () => { key('e'); key('e'); key('j'); key('e'); });
  await settle(250);
  assert.equal(batches(s).length, 2);
  assert.match(s.row('Ada').textContent + s.row('Grace').textContent, /Closed.*Closed/);
});

test('R opens the row and goes to the reply, L opens its labels, and both work on the open conversation', async (t) => {
  const s = await many(t, { features: { ...MANY, labels: true } }, labeled);
  await s.goTo('Grace');
  await s.press('r');
  assert.equal(s.host.querySelector('h2').textContent, 'Hours');
  assert.ok(document.activeElement === s.box());
  assert.equal(s.box().value, '');
  await act(async () => document.activeElement.blur());
  await s.press('l');
  assert.ok(s.host.querySelector('.msgr-talk .msgr-picker'), 'the open conversation has its own');
  await s.click(s.button('Done'));
  await s.goTo('Ada');
  await s.press('l');
  assert.match(s.host.querySelector('.msgr-inbox .msgr-picker').textContent, /^Ada Example/);
  assert.deepEqual(s.picked(), [], 'it selects nobody');
  await s.click(s.boxFor('Family'));
  await act(async () => s.find().form.requestSubmit());
  await settle();
  assert.match(s.row('Ada').getAttribute('aria-label'), /Labels: Family/);
  assert.equal(s.focused(), 'Ada Example');
});

test('shortcuts never fire while typing, in any field', async (t) => {
  const s = await many(t, { features: { ...MANY, labels: true } }, labeled);
  await s.click(s.row('Grace').querySelector('.msgr-row__name'));
  await s.click(s.button('Subject'));
  await s.click(s.button('Add next action'));
  await s.click(s.button('Labels'));
  await s.click(s.button('Filters'));
  const before = await s.store.listMessages({ trashed: false, limit: 9 });
  const fields = [...s.host.querySelectorAll('input:not([type=checkbox]), textarea, select')];
  assert.ok(fields.length >= 9, `${fields.length} fields`);
  const editor = document.createElement('div');
  editor.setAttribute('contenteditable', 'true');
  s.host.querySelector('.msgr').append(editor);
  const sent = s.calls.length;
  for (const field of [...fields, editor]) {
    for (const key of ['j', 'k', 'x', 'l', 'r', 'e', '#', '?']) assert.equal((await act(async () => { const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }); field.dispatchEvent(event); return event; })).defaultPrevented, false, `${key} in ${field.outerHTML.slice(0, 80)}`);
  }
  editor.remove();
  await settle();
  assert.equal(s.calls.length, sent);
  assert.deepEqual([await s.store.listMessages({ trashed: false, limit: 9 }), s.picked(), Boolean(s.host.querySelector('.msgr-help'))], [before, [], false]);
});

test('the browser’s own shortcuts, and keys pressed elsewhere on the page, are left alone', async (t) => {
  const s = await many(t);
  await s.goTo('Ada');
  for (const init of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { shiftKey: true }, { isComposing: true }]) assert.equal((await s.press('e', init)).defaultPrevented, false, JSON.stringify(init));
  const outside = document.createElement('button');
  document.body.append(outside);
  t.after(() => outside.remove());
  assert.equal((await s.press('e', {}, outside)).defaultPrevented, false);
  assert.equal(batches(s).length, 0);
  await s.goTo('Ada');
  await s.press('#', { altKey: true });
  assert.equal(names(s).length, 2, 'some keyboards need Alt for #');
});

test('? lists the shortcuts, and they can be turned off for good', async (t) => {
  const s = await many(t);
  await s.goTo('Grace');
  await s.press('?');
  const help = () => s.host.querySelector('.msgr-help');
  assert.ok(document.activeElement === help());
  assert.deepEqual([...help().querySelectorAll('kbd')].map((el) => el.textContent), ['J', 'K', 'X', 'R', 'E', '#', '?'], 'no L without labels');
  await s.press('e');
  assert.equal(batches(s).length, 0, 'reading the list closes nobody');
  await s.press('?');
  assert.deepEqual([Boolean(help()), s.focused()], [false, 'Grace Sample']);
  s.inBar('Keyboard shortcuts').focus();
  await s.click(s.inBar('Keyboard shortcuts'));
  await s.click(help().querySelector('input'));
  await s.click(s.button('Done'));
  assert.ok(document.activeElement === s.inBar('Keyboard shortcuts'));
  await s.goTo('Grace');
  assert.equal((await s.press('e')).defaultPrevented, false);
  assert.equal(batches(s).length, 0);
  const again = await site(t, { features: MANY });
  await act(async () => again.row('Ada').focus());
  await act(async () => document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'e', bubbles: true, cancelable: true })));
  await settle();
  assert.equal(batches(again).length, 0, 'also on the next visit');
});

test('switched off, there is nothing to select and no shortcut', async (t) => {
  const s = await many(t, { features: ON });
  assert.deepEqual([Boolean(s.bar()), Boolean(s.host.querySelector('.msgr-pick')), s.row('Ada').getAttribute('aria-selected')], [false, false, null]);
  await s.goTo('Ada');
  assert.equal((await s.press('#')).defaultPrevented, false);
  assert.equal(names(s).length, 3);
});

const NEW_ON = { features: { ...ON, templates: true, newEmails: true }, templates: createMemoryTemplates(), look: { name: 'Example Studio' } };
const fieldOf = (s, label) => document.getElementById([...s.host.querySelectorAll('.msgr-edit label')].find((el) => el.textContent.startsWith(label)).htmlFor);
const until = async (ready) => { for (let i = 0; i < 100 && !ready(); i++) await settle(20); };
/** Waits until a new email was sent and the list shows it. */
const sent = (s) => until(() => !s.host.querySelector('.msgr-edit, .msgr-check') && s.rows().some((el) => /You: |Replied/.test(el.textContent)));
/** Opens a new email and fills it in. */
async function compose(s, { to = 'noor@example.com', subject = 'Your visit', text = 'Shall we meet on Monday?' } = {}) {
  await s.click(s.button('New email'));
  for (const [label, value] of [['To', to], ['Subject', subject], ['Message', text]]) if (value) await s.type(fieldOf(s, label), value);
}

test('a new email is checked in the company look, sent once, and opens as a conversation marked Replied', async (t) => {
  const s = await site(t, NEW_ON);
  await s.click(s.button('New email'));
  assert.equal(document.activeElement, fieldOf(s, 'To'), 'typing starts at the address');
  await s.type(fieldOf(s, 'To'), 'noor@example.com');
  await s.type(fieldOf(s, 'Subject'), 'Your visit');
  await s.type(fieldOf(s, 'Message'), 'Shall we meet on Monday?');
  await s.click(s.button('Preview'));
  assert.match(s.host.querySelector('iframe').srcdoc, /Example Studio.*Shall we meet on Monday\?/s);
  assert.match(s.host.querySelector('.msgr-check__subject').textContent, /Your visit.*noor@example\.com/);
  assert.equal(s.mail.length, 0, 'nothing is sent yet');
  await act(async () => { s.button('Send').click(); s.button('Send').click(); });
  await sent(s);
  assert.deepEqual(s.mail.map(({ to, subject }) => [to, subject]), [['noor@example.com', 'Your visit']]);
  assert.match(s.row('noor@example.com').textContent, /Your visit.*You: Shall we meet on Monday\?.*Replied/);
  assert.equal(s.host.querySelector('h2').textContent, 'Your visit');
  assert.equal(document.activeElement, s.host.querySelector('h2'), 'the focus goes to the conversation');
  assert.match(s.host.querySelector('.msgr-timeline').textContent, /You.*Shall we meet on Monday\?/);
  assert.match(s.host.querySelector('.msgr-box').textContent, /Sent\./);
  await s.click(s.button('New email'));
  assert.equal(fieldOf(s, 'To').value, '', 'the next one starts empty');
});

test('what is missing in a new email is said at its field, before anything is asked', async (t) => {
  const s = await site(t, NEW_ON);
  await s.click(s.button('New email'));
  assert.doesNotMatch(s.text(), /Enter one email address/);
  await s.click(s.button('Preview'));
  assert.match(s.text(), /Enter one email address\..*Add a subject\..*Write the email first\./);
  assert.equal(document.activeElement, fieldOf(s, 'To'));
  await s.type(fieldOf(s, 'To'), 'noor@example.com, eve@example.com');
  await s.click(s.button('Preview'));
  assert.match(s.text(), /Enter one email address\./);
  await s.type(fieldOf(s, 'To'), 'noor@example.com');
  await s.click(s.button('Preview'));
  assert.equal(document.activeElement, fieldOf(s, 'Subject'));
  assert.equal(s.calls.filter((call) => call.includes('/emails')).length, 0);
});

test('a new email that was not sent keeps its words and says so, also after looking elsewhere', async (t) => {
  let answer;
  const s = await site(t, { ...NEW_ON, intercept: (method, path) => (path.endsWith('/emails') ? new Promise((resolve) => { answer = resolve; }) : undefined) });
  await compose(s);
  await s.click(s.button('Preview'));
  await s.click(s.button('Send'));
  await act(async () => answer(refuse('The email wasn’t sent. Please try again.', 502)));
  await settle();
  assert.match(s.host.querySelector('[role="alert"]').textContent, /wasn’t sent/);
  await s.click(s.button('Send'));
  await s.click(s.row('Ada'));
  await act(async () => answer(refuse('The email wasn’t sent. Please try again.', 502)));
  await settle();
  assert.match(s.host.querySelector('.msgr-notice').textContent, /New email not sent\..*wasn’t sent/);
  assert.equal(s.host.querySelector('h2').textContent, 'Workshop', 'the owner stays where they are');
  await s.click(s.button('New email'));
  assert.deepEqual(['To', 'Subject', 'Message'].map((label) => fieldOf(s, label).value), ['noor@example.com', 'Your visit', 'Shall we meet on Monday?']);
  assert.match(s.host.querySelector('.msgr-box').textContent, /wasn’t sent/);
});

test('a new email that arrives while the owner looks elsewhere does not take them away', async (t) => {
  let release;
  const s = await site(t, { ...NEW_ON, hold: (method, path) => (path.endsWith('/emails') ? new Promise((resolve) => { release = resolve; }) : undefined) });
  await compose(s);
  await s.click(s.button('Preview'));
  await s.click(s.button('Send'));
  await s.click(s.row('Ada'));
  await act(async () => release());
  await sent(s);
  assert.equal(s.host.querySelector('h2').textContent, 'Workshop');
  assert.match(s.host.querySelector('.msgr-notice').textContent, /Sent to noor@example\.com\./);
  assert.ok(s.row('noor@example.com'));
});

test('an email to someone in the list says it joins their conversation', async (t) => {
  const s = await site(t, NEW_ON);
  await compose(s, { to: 'ada@example.com' });
  await s.click(s.button('Preview'));
  assert.match(s.host.querySelector('.msgr-check').textContent, /Joins your conversation with Ada Example\./);
  await s.click(s.button('Send'));
  await sent(s);
  assert.equal(names(s).filter((name) => name === 'Ada Example').length, 1);
  assert.match(s.row('Ada').textContent, /Replied/);
  assert.match(s.host.querySelector('.msgr-timeline').textContent, /Is there room\?.*Shall we meet on Monday\?/);
});

test('a new email can come from a template, with its own subject and what is missing filled in', async (t) => {
  const templates = createMemoryTemplates();
  await templates.insertTemplate({ name: 'Welcome', subject: 'Welcome, {{first_name}}', body: 'Hi {{first_name}}.', format: 'text', status: 'on', updatedAt: minutesAgo(1) });
  const s = await site(t, { ...NEW_ON, templates });
  await compose(s, { subject: '', text: '' });
  await s.click([...s.host.querySelectorAll('.msgr-tools button')].find((el) => el.textContent === 'Template'));
  await until(() => s.host.querySelector('.msgr-fields input'));
  assert.doesNotMatch(s.text(), /Add a subject/);
  await s.type(s.host.querySelector('.msgr-fields input'), 'Noor');
  await settle(500);
  await s.click(s.button('Send'));
  await sent(s);
  assert.deepEqual(s.mail.map(({ to, subject }) => [to, subject]), [['noor@example.com', 'Welcome, Noor']]);
});

test('Back keeps a new email, and Discard asks before it throws one away', async (t) => {
  const s = await site(t, NEW_ON);
  await compose(s);
  await s.click(s.button('Back'));
  assert.equal(document.activeElement, s.button('New email'));
  await s.click(s.button('New email'));
  assert.equal(fieldOf(s, 'Subject').value, 'Your visit');
  await s.click(s.button('Discard'));
  assert.match(s.text(), /Unsent text will be lost\./);
  await s.click(s.button('Discard'));
  assert.equal(s.host.querySelector('.msgr-edit'), null);
  await s.click(s.button('New email'));
  assert.equal(fieldOf(s, 'Subject').value, '');
});

test('New email is there only when the site turned it on, email is connected, and not in the trash', async (t) => {
  assert.equal((await site(t)).button('New email'), undefined);
  assert.equal((await site(t, { ...NEW_ON, emailConnected: () => false })).button('New email'), undefined);
  const s = await site(t, NEW_ON);
  assert.ok(s.button('New email'));
  await s.click(s.button('Trash'));
  assert.equal(s.button('New email'), undefined);
});

const TEMPLATE = { name: 'Visit', subject: 'Your visit', body: 'Hi {{first_name}}, see you {{visit_day}}.', format: 'text', status: 'on', updatedAt: minutesAgo(60) };
async function tabbed(t, config = {}) {
  const templates = createMemoryTemplates();
  await templates.insertTemplate(TEMPLATE);
  const s = await site(t, { features: { ...ON, templates: true }, templates, look: () => ({ name: 'Example Site' }), ...config, props: { replyTabs: true, ...config.props } });
  const tabs = () => [...s.host.querySelectorAll('[role="tab"]')];
  return { ...s, tabs, tab: (name) => tabs().find((el) => el.textContent === name), chosen: () => s.host.querySelector('[role="tab"][aria-selected="true"]')?.textContent };
}

test('with replyTabs a note and a reply keep their own text, and a note is never emailed', async (t) => {
  const s = await tabbed(t);
  await s.click(s.row('Ada'));
  assert.deepEqual(s.tabs().map((el) => el.textContent), ['Reply', 'Private note', 'Send a template']);
  assert.equal(s.button('Private note'), undefined, 'only the tab');
  assert.match(s.host.querySelector('.msgr-letter').textContent, /To.*<ada@example\.com>/, 'who gets it is in view');
  assert.match(s.host.querySelector('.msgr-letter input').value, /^Re: /, 'and so is the subject');
  assert.equal(s.button('Subject'), undefined);
  await s.type(s.box(), 'Yes, two places.');
  await s.click(s.tab('Private note'));
  assert.equal(s.box().value, '');
  assert.equal(s.button('Send'), undefined, 'a note has no Send');
  assert.match(s.text(), /Only you can see this/);
  await s.type(s.box(), 'Pays late');
  await s.click(s.tab('Reply'));
  assert.equal(s.box().value, 'Yes, two places.');
  await s.click(s.button('Send'));
  assert.equal(s.mail.length, 1);
  assert.doesNotMatch(s.mail[0].text + s.mail[0].html, /Pays late/);
  await s.click(s.tab('Private note'));
  assert.equal(s.box().value, 'Pays late', 'sending the reply leaves the note');
  await s.click(s.button('Save note'));
  assert.equal(s.mail.length, 1, 'a note is never emailed');
  assert.match(s.host.querySelector('.msgr-said--note').textContent, /Pays late/);
  assert.equal(s.box().value, '');
  assert.equal(s.chosen(), 'Private note', 'it stays in its tab');
});

test('phoneIcons is off unless set, and every icon keeps its name', async (t) => {
  const plain = await tabbed(t);
  assert.equal(plain.host.querySelector('.msgr').hasAttribute('data-phone-icons'), false);
  const s = await tabbed(t, { props: { phoneIcons: true } });
  assert.equal(s.host.querySelector('.msgr').hasAttribute('data-phone-icons'), true);
  await s.click(s.row('Ada'));
  const words = [...s.host.querySelectorAll('.msgr-word')];
  for (const name of ['All', 'New', 'Needs reply', 'Reply', 'Private note', 'Send a template', 'Send']) {
    const word = words.find((el) => el.textContent === name);
    assert.ok(word, `${name} is still there to be read out`);
    assert.ok(word.parentElement.querySelector('svg'), `${name} has an icon to stand for it`);
  }
});

test('with replyTabs a note that was not saved says so in its own tab only', async (t) => {
  const s = await tabbed(t, { intercept: (method, path) => (method === 'POST' && /note/.test(path) ? refuse('No room.') : undefined) });
  await s.click(s.row('Ada'));
  await s.click(s.tab('Private note'));
  await s.type(s.box(), 'Pays late');
  await s.click(s.button('Save note'));
  assert.match(s.host.querySelector('.msgr-box [role="alert"]').textContent, /No room/);
  assert.equal(s.box().value, 'Pays late');
  await s.click(s.tab('Reply'));
  assert.equal(s.host.querySelector('.msgr-box [role="alert"]'), null);
});

test('with replyTabs the template tab keeps the tabs in view, and Send goes back to the reply', async (t) => {
  const s = await tabbed(t);
  await s.click(s.row('Ada'));
  await s.click(s.tab('Send a template'));
  await settle(100);
  assert.equal(s.chosen(), 'Send a template');
  assert.equal(s.host.querySelector('.msgr-timeline'), null, 'the email takes the space');
  const day = [...s.host.querySelectorAll('.msgr-fields input')][0];
  await s.type(day, 'Thursday');
  await settle(500);
  await s.click(s.button('Send'));
  await settle(50);
  assert.equal(s.mail.length, 1);
  assert.match(s.mail[0].text, /see you Thursday/);
  assert.equal(s.chosen(), 'Reply');
  assert.equal(document.activeElement, s.box());
});

test('with replyTabs the arrow keys move between tabs and keep the focus there', async (t) => {
  const s = await tabbed(t);
  await s.click(s.row('Ada'));
  const press = async (key) => { await act(async () => { document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); document.activeElement.dispatchEvent(new window.KeyboardEvent('keyup', { key, bubbles: true })); }); await settle(); };
  await act(async () => s.tab('Reply').focus());
  await press('ArrowRight');
  assert.equal(s.chosen(), 'Private note');
  assert.equal(document.activeElement, s.tab('Private note'));
  await press('ArrowRight');
  assert.equal(document.activeElement, s.tab('Send a template'), 'the form does not take the focus');
  await press('ArrowLeft');
  assert.equal(document.activeElement, s.tab('Private note'));
});

test('with replyTabs only what is possible is offered, and one thing alone has no tabs', async (t) => {
  const s = await tabbed(t);
  await s.click(s.row('Lin'));
  assert.equal(s.tabs().length, 0, 'no email address: only notes');
  await s.type(s.box(), 'Call at three');
  await s.click(s.button('Save note'));
  assert.match(s.host.querySelector('.msgr-said--note').textContent, /Call at three/);
  const bare = await tabbed(t, { features: { replies: true } });
  await bare.click(bare.row('Ada'));
  assert.equal(bare.tabs().length, 0);
  assert.ok(bare.button('Send'));
});

test('with replyTabs a template still being sent does not pull the owner out of a note', async (t) => {
  let release;
  let fail = false;
  const s = await tabbed(t, { intercept: (_method, path) => (path.endsWith('/replies') ? new Promise((resolve) => { release = () => resolve(fail ? refuse('Not sent.') : undefined); }) : undefined) });
  await s.click(s.row('Ada'));
  for (fail of [true, false]) {
    await s.click(s.tab('Send a template'));
    await settle(100);
    await s.type(s.host.querySelector('.msgr-fields input'), 'Thursday');
    await settle(500);
    await s.click(s.button('Send'));
    await s.click(s.tab('Private note'));
    await act(async () => release());
    await settle(50);
    assert.equal(s.chosen(), 'Private note');
    assert.ok(document.activeElement !== s.box(), 'the focus is not moved into a box');
    assert.match(s.host.querySelector('.msgr-box').textContent, fail ? /Not sent/ : /Sent/, 'and it says how it went');
  }
});

// GemsForge/ui#283: a button that goes away when it is pressed passes the focus on. `press` holds the focus first, as a key press does.
// Not assert.equal: printing two elements that differ takes minutes.
const hasFocus = (el, why = 'the focus is where it should be') => assert.ok(el && document.activeElement === el, `${why}; it is on ${document.activeElement?.outerHTML.slice(0, 120)}`);
const press = async (s, el) => { assert.ok(el, 'the control is there'); await act(async () => el.focus()); hasFocus(el); await s.click(el); await settle(60); };

test('Subject moves the focus to the subject field', async (t) => {
  const s = await site(t);
  await s.click(s.row('Ada'));
  await press(s, s.button('Subject'));
  hasFocus(s.host.querySelector('.msgr-box input'));
});

test('Close moves the focus to the status, unless the owner has gone on or it failed', async (t) => {
  let fail = false;
  let wait;
  const s = await site(t, { intercept: async (method, path) => {
    if (method === 'GET' || !path.endsWith('/status')) return undefined;
    await wait;
    return fail ? refuse('Not saved.') : undefined;
  } });
  const closeButton = () => s.host.querySelector('.msgr-actions button[aria-label="Close"]');
  await s.click(s.row('Ada'));
  fail = true;
  await press(s, closeButton());
  assert.match(s.text(), /Not saved\./);
  hasFocus(closeButton(), 'a failed Close keeps the focus');
  fail = false;
  await press(s, closeButton());
  assert.ok(!closeButton());
  hasFocus(s.host.querySelector('.msgr-actions select'));
  assert.equal(document.activeElement.value, 'closed');

  await s.click(s.row('Grace'));
  let release;
  wait = new Promise((resolve) => { release = resolve; });
  await press(s, closeButton());
  await act(async () => s.box().focus());
  release();
  await settle(60);
  assert.ok(!closeButton());
  hasFocus(s.box(), 'the focus is not taken from the reply box');
});

test('Clear selection moves the focus to Select all', async (t) => {
  const s = await site(t, { features: { ...ON, batch: true } });
  const all = () => s.host.querySelector('.msgr-batch input');
  await s.click(all());
  await press(s, s.button('Clear selection'));
  hasFocus(all());
  assert.equal(all().checked, false);
});

test('the last More moves the focus to the first conversation it added, and an earlier one keeps it', async (t) => {
  const people = Array.from({ length: 25 }, (_, i) => ({ name: `Person ${i + 1}`, email: `p${i + 1}@example.com`, topic: 'Hello', text: 'Hi.', channel: 'form', at: minutesAgo(i + 1) }));
  const s = await site(t, { people, settings: { pageSize: 10 } });
  await press(s, s.button('Show more'));
  assert.equal(s.rows().length, 20);
  hasFocus(s.button('Show more'));
  await press(s, s.button('Show more'));
  assert.equal(s.rows().length, 25);
  hasFocus(s.rows()[20]);
});

test('Try again keeps the focus: the list, a conversation and the templates', async (t) => {
  let broken = '';
  const s = await full(t, { intercept: (method, path) => (broken && method === 'GET' && new RegExp(broken).test(path) ? refuse('Down.') : undefined) });
  broken = '/conversations/';
  await s.click(s.row('Ada'));
  broken = '';
  await press(s, s.button('Try again'));
  assert.ok(s.box(), 'it opened');
  hasFocus(s.host.querySelector('.msgr-title'));

  broken = '/templates';
  await s.click(s.button('Templates'));
  broken = '';
  await press(s, s.button('Try again'));
  assert.ok(s.rows().length, 'the templates are there');
  hasFocus(s.button('New template'));

  broken = '/conversations';
  const other = await site(t, { intercept: (method) => (broken && method === 'GET' ? refuse('Down.') : undefined) });
  await press(other, other.button('Try again'));
  hasFocus(other.button('Try again'), 'still failing');
  broken = '';
  await press(other, other.button('Try again'));
  hasFocus(other.rows()[0]);
});

test('Cancel on a saved template moves the focus to its title', async (t) => {
  const s = await full(t);
  await s.click(s.button('Templates'));
  await s.click(s.rows()[0]);
  await s.type(s.host.querySelector('.msgr-fields input'), 'Another name');
  await press(s, s.button('Cancel'));
  assert.ok(!s.button('Cancel'));
  hasFocus(s.host.querySelector('.msgr-title'));
});

test('an email preview says when the focus is inside it', async (t) => {
  const s = await full(t);
  await s.click(s.button('Templates'));
  await s.click(s.rows()[0]);
  await s.click(s.button('Preview'));
  const frame = s.host.querySelector('.msgr-check .msgr-email');
  const blur = () => act(async () => window.dispatchEvent(new window.Event('blur')));
  await blur();
  assert.equal(frame.dataset.focused, undefined, 'leaving the page for another window is not it');
  await act(async () => frame.focus());
  await blur();
  assert.equal(frame.dataset.focused, 'true');
  await act(async () => s.button('Back to editing').focus());
  assert.equal(frame.dataset.focused, undefined);
});
