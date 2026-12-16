// Dashboard components (GemsForge/ui#98): ProcessMap and RenewalCountdown, in jsdom. jsdom has no layout, so
// the drawn lines, container-query stacking and contrast are checked in a browser (the Storybook smoke).
import './dom.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { JSDOM } from 'jsdom';
import { ProcessMap, RenewalCountdown, processMapReach, renewalStatus, formatRenewalDate, todayIn, isCalendarDate } from '@gemsforge/ui';

const parse = (html) => new JSDOM(`<body>${html}</body>`).window.document.body.firstElementChild;
const render = (el) => parse(renderToString(el));

async function mount(el) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(el));
  return { host, rerender: (next) => act(async () => root.render(next)), unmount: async () => { await act(async () => root.unmount()); host.remove(); } };
}
const click = (el) => act(async () => el.click());
const key = (el, k) => act(async () => el.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })));

const columns = [{ id: 'a', title: 'Sources', icon: 'file' }, { id: 'b', title: 'Carriers' }, { id: 'c', title: 'Readers' }];
const nodes = [
  { id: 'src', column: 'a', title: 'Handbook', subtitle: 'v2', status: 'ok', icon: 'book', details: [{ label: 'When', text: 'Every session' }], href: '#h', hrefLabel: 'Open the handbook' },
  { id: 'old', column: 'a', title: 'Saved notes', status: 'broken' },
  { id: 'copy', column: 'b', title: 'Nightly copy', status: 'watch', times: ['2:00 AM'] },
  { id: 'w', column: 'c', title: 'Writer', status: 'ok' },
  { id: 'd', column: 'c', title: 'Digest', status: 'broken' },
];
const links = [{ from: 'src', to: 'copy', status: 'watch' }, { from: 'copy', to: 'w', status: 'watch' }, { from: 'old', to: 'd', status: 'broken' }];
const map = (p = {}) => h(ProcessMap, { label: 'Sample flow', columns, nodes, links, ...p });

test('processMapReach follows links upstream and downstream, and only those', () => {
  assert.deepEqual([...processMapReach(links, 'copy')].sort(), ['copy', 'src', 'w']);
  assert.deepEqual([...processMapReach(links, 'd')].sort(), ['d', 'old']);
  assert.deepEqual([...processMapReach(links, 'nobody')], ['nobody']);
  // A loop must not hang.
  assert.deepEqual([...processMapReach([{ from: 'x', to: 'y', status: 'ok' }, { from: 'y', to: 'x', status: 'ok' }], 'x')].sort(), ['x', 'y']);
});

test('ProcessMap renders a named group of columns with toggle buttons, a key and the status words', () => {
  const el = render(map({ statusLabels: { ok: { label: 'Always current' } } }));
  const group = el.querySelector('[role="group"]');
  assert.equal(group.getAttribute('aria-label'), 'Sample flow');
  assert.equal(el.querySelectorAll('.gf-pmap__col').length, 3);
  assert.deepEqual([...el.querySelectorAll('.gf-pmap__colh')].map((x) => x.tagName), ['H3', 'H3', 'H3']);
  const buttons = el.querySelectorAll('button.gf-pmap__node');
  assert.equal(buttons.length, 5);
  for (const b of buttons) {
    assert.equal(b.getAttribute('type'), 'button');
    assert.equal(b.getAttribute('aria-pressed'), 'false');
  }
  const key = el.querySelector('.gf-status-key');
  assert.deepEqual([...key.querySelectorAll('.gf-status-key__name')].map((x) => x.textContent), ['Always current', 'Needs a look', 'Broken']);
  // Status is never colour alone: each box carries its word and the class that sets its line style.
  const copy = buttons[2];
  assert.match(copy.className, /gf-st-watch/);
  assert.match(copy.textContent, /Needs a look/);
  assert.match(copy.textContent, /2:00 AM/);
  assert.equal(el.querySelector('svg.gf-pmap__wires').getAttribute('aria-hidden'), 'true');
  for (const svg of el.querySelectorAll('svg.gf-dash-icon')) assert.equal(svg.getAttribute('aria-hidden'), 'true');
  assert.match(el.querySelector('.gf-pmap__panel').textContent, /Pick a box/);
  assert.equal(el.querySelector('.gf-pmap__panel').getAttribute('aria-live'), 'polite');
});

test('ProcessMap hides the key and instruction on request and uses the heading level given', () => {
  const el = render(map({ showKey: false, instruction: null, headingLevel: 2 }));
  assert.equal(el.querySelector('.gf-status-key'), null);
  assert.equal(el.querySelector('.gf-pmap__howto'), null);
  assert.equal(el.querySelector('.gf-pmap__colh').tagName, 'H2');
});

test('choosing a box lights its path, fills the panel, and a second press or Escape clears it', async () => {
  const seen = [];
  const m = await mount(map({ onSelectedChange: (id) => seen.push(id) }));
  const box = (id) => [...m.host.querySelectorAll('button.gf-pmap__node')].find((b) => b.textContent.startsWith(nodes.find((n) => n.id === id).title));
  await click(box('copy'));
  assert.equal(box('copy').getAttribute('aria-pressed'), 'true');
  assert.match(box('src').className, /is-on/);
  assert.match(box('w').className, /is-on/);
  assert.match(box('d').className, /is-off/);
  assert.ok(m.host.querySelector('.gf-pmap__map--lit'));
  const panel = m.host.querySelector('.gf-pmap__panel');
  assert.equal(panel.querySelector('h3').textContent, 'Nightly copy');
  assert.deepEqual([...panel.querySelectorAll('.gf-pmap__chip')].map((c) => c.textContent).sort(), ['Handbook', 'Writer']);
  // A connected chip selects that box and moves focus to it.
  await click([...panel.querySelectorAll('.gf-pmap__chip')].find((c) => c.textContent === 'Handbook'));
  assert.equal(box('src').getAttribute('aria-pressed'), 'true');
  assert.equal(document.activeElement, box('src'));
  assert.match(panel.textContent, /When/);
  assert.equal(panel.querySelector('a').getAttribute('href'), '#h');
  assert.equal(panel.querySelector('a').textContent, 'Open the handbook');
  await click(box('src'));
  assert.equal(box('src').getAttribute('aria-pressed'), 'false');
  await click(box('d'));
  await key(box('d'), 'Escape');
  assert.equal(m.host.querySelector('.gf-pmap__map--lit'), null);
  assert.deepEqual(seen, ['copy', 'src', null, 'd', null]);
  await m.unmount();
});

test('highlight lights a set of boxes without selecting one; controlled selection follows the prop', async () => {
  const el = render(map({ highlight: ['src', 'copy'] }));
  const on = [...el.querySelectorAll('.gf-pmap__node.is-on')].map((b) => b.querySelector('.gf-pmap__title').textContent);
  assert.deepEqual(on, ['Handbook', 'Nightly copy']);
  assert.equal(el.querySelectorAll('[aria-pressed="true"]').length, 0);
  const m = await mount(map({ selected: 'w', onSelectedChange: () => {} }));
  assert.equal(m.host.querySelector('[aria-pressed="true"]').querySelector('.gf-pmap__title').textContent, 'Writer');
  await m.rerender(map({ selected: null, onSelectedChange: () => {} }));
  assert.equal(m.host.querySelectorAll('[aria-pressed="true"]').length, 0);
  // An unknown id is ignored rather than breaking the map.
  await m.rerender(map({ selected: 'missing', onSelectedChange: () => {} }));
  assert.match(m.host.querySelector('.gf-pmap__panel').textContent, /Pick a box/);
  await m.unmount();
});

test('suggestions show as shortcuts in the empty panel', async () => {
  const m = await mount(map({ suggestions: ['d', 'missing'] }));
  const chips = m.host.querySelectorAll('.gf-pmap__panel .gf-pmap__chip');
  assert.deepEqual([...chips].map((c) => c.textContent), ['Digest']);
  await click(chips[0]);
  assert.equal(m.host.querySelector('.gf-pmap__panel h3').textContent, 'Digest');
  await m.unmount();
});

test('renewalStatus counts whole days and moves through the thresholds', () => {
  const t = '2026-03-02';
  const at = (d) => renewalStatus(d, t);
  assert.deepEqual(at('2026-03-24'), { days: 22, level: 'ok', cancelBy: '2026-03-23' });
  assert.equal(at('2026-03-23').level, 'watch'); // 21 days
  assert.equal(at('2026-03-10').level, 'watch'); // 8 days
  assert.equal(at('2026-03-09').level, 'broken'); // 7 days
  assert.deepEqual(at('2026-03-02'), { days: 0, level: 'broken', cancelBy: null });
  assert.deepEqual(at('2026-02-27'), { days: -3, level: 'past', cancelBy: null });
  assert.deepEqual(at(''), { days: null, level: 'unknown', cancelBy: null });
  assert.deepEqual(at('2026-3-9'), { days: null, level: 'unknown', cancelBy: null });
  // Impossible calendar dates are unknown, not rolled over into the next month (#103 review).
  for (const bad of ['2027-02-30', '2027-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '2026-01-00', '2026-01-32']) {
    assert.deepEqual(at(bad), { days: null, level: 'unknown', cancelBy: null }, bad);
  }
  assert.equal(at('2028-02-29').level, 'ok'); // leap day exists in 2028
  assert.equal(renewalStatus('2026-04-01', '2026-02-30').level, 'unknown'); // a bad "today" too
  assert.equal(renewalStatus('2026-04-01', t, { watch: 40, broken: 10 }).level, 'watch');
  // Daylight saving and month ends don't shift the count.
  assert.equal(renewalStatus('2026-03-09', '2026-03-07').days, 2);
  assert.equal(renewalStatus('2027-01-01', '2026-12-31').cancelBy, '2026-12-31');
});

test('todayIn and formatRenewalDate use the given zone and never shift the date', () => {
  const late = new Date('2026-03-03T03:30:00Z'); // 10:30 PM on 2 Mar in New York
  assert.equal(todayIn('America/New_York', late), '2026-03-02');
  assert.equal(todayIn('UTC', late), '2026-03-03');
  assert.equal(formatRenewalDate('2027-01-06'), 'Wed, Jan 6, 2027');
});

test('RenewalCountdown shows days, status word, cancel-by date and an accessible bar', () => {
  const el = render(h(RenewalCountdown, { name: 'Sample Pro plan', date: '2026-03-05', today: '2026-03-02', goal: 'cancel', estimated: true, plan: 'Pro, monthly', manageHref: '#b' }));
  assert.equal(el.tagName, 'SECTION');
  const heading = el.querySelector('h3');
  assert.equal(el.getAttribute('aria-labelledby'), heading.id);
  assert.equal(heading.textContent, 'Sample Pro plan');
  assert.match(el.className, /gf-st-broken/);
  assert.equal(el.querySelector('.gf-status-pill').textContent, 'This week');
  assert.equal(el.querySelector('.gf-renewal__big b').textContent, '3');
  assert.equal(el.querySelector('[role="img"]').getAttribute('aria-label'), '3 days left');
  const tags = [...el.querySelectorAll('.gf-renewal__tags li')].map((x) => x.textContent);
  assert.deepEqual(tags, ['Renews Thu, Mar 5, 2026', 'Estimated date', 'Pro, monthly', 'Cancel by Wed, Mar 4, 2026']);
  assert.equal(el.querySelector('a').textContent, 'Open billing');
  assert.equal(el.querySelector('form'), null);
});

test('RenewalCountdown without a date, or with a past one, says what to do', () => {
  const none = render(h(RenewalCountdown, { name: 'Next plan', today: '2026-03-02' }));
  assert.equal(none.querySelector('.gf-status-pill').textContent, 'Date needed');
  assert.equal(none.querySelector('[role="img"]'), null);
  const past = render(h(RenewalCountdown, { name: 'Old plan', date: '2026-02-01', today: '2026-03-02', goal: 'cancel' }));
  assert.equal(past.querySelector('.gf-status-pill').textContent, 'Check the date');
  assert.match(past.textContent, /renewal date has passed/);
  assert.doesNotMatch(past.textContent, /Cancel by/);
  const keep = render(h(RenewalCountdown, { name: 'Kept plan', date: '2026-03-05', today: '2026-03-02' }));
  assert.doesNotMatch(keep.textContent, /Cancel by/);
});

test('the date field reports a saved date, refuses an empty one with a tied error, and shows the page error', async () => {
  const saved = [];
  const m = await mount(h(RenewalCountdown, { name: 'Sample plan', date: null, today: '2026-03-02', onDateChange: (d) => saved.push(d) }));
  const input = m.host.querySelector('input[type="date"]');
  assert.equal(m.host.querySelector(`label[for="${input.id}"]`).textContent, 'Renewal date');
  const form = m.host.querySelector('form');
  await act(async () => form.requestSubmit());
  assert.deepEqual(saved, []);
  assert.equal(input.getAttribute('aria-invalid'), 'true');
  const err = m.host.querySelector(`#${CSS.escape(input.getAttribute('aria-describedby'))}`);
  assert.equal(err.textContent, 'Pick a date first.');
  assert.equal(err.getAttribute('role'), 'alert');
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, '2026-04-01');
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  await act(async () => form.requestSubmit());
  assert.deepEqual(saved, ['2026-04-01']);
  assert.equal(input.getAttribute('aria-invalid'), null);
  await m.rerender(h(RenewalCountdown, { name: 'Sample plan', date: '2026-04-01', today: '2026-03-02', onDateChange: () => {}, dateError: 'Could not save. Try again.' }));
  assert.match(m.host.querySelector('[role="alert"]').textContent, /Could not save/);
  await m.unmount();
});

test('isCalendarDate accepts only real YYYY-MM-DD dates', () => {
  for (const ok of ['2026-01-31', '2028-02-29', '2026-12-31']) assert.equal(isCalendarDate(ok), true, ok);
  for (const bad of ['', null, undefined, '2027-02-30', '2027-02-29', '2026-04-31', '2026-13-01', '2026-1-01', '2026-01-01T00:00']) {
    assert.equal(isCalendarDate(bad), false, String(bad));
  }
});

test('the date field refuses an impossible date and never reports it', async () => {
  const saved = [];
  const m = await mount(h(RenewalCountdown, { name: 'Sample plan', date: '2027-02-30', today: '2026-03-02', onDateChange: (d) => saved.push(d) }));
  assert.match(m.host.textContent, /Date needed/);
  assert.doesNotMatch(m.host.textContent, /Cancel by/);
  const input = m.host.querySelector('input[type="date"]');
  await act(async () => m.host.querySelector('form').requestSubmit());
  assert.deepEqual(saved, []);
  assert.equal(input.getAttribute('aria-invalid'), 'true');
  const err = m.host.querySelector(`#${CSS.escape(input.getAttribute('aria-describedby'))}`);
  assert.equal(err.textContent, 'That date does not exist. Pick a real date.');
  await m.unmount();
});
