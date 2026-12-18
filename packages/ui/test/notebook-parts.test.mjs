// Project notebook parts (GemsForge/ui#149) in jsdom: StatusTable, SlotTree and Term markup, the words
// each tone reads, and the tooltip's keyboard and pointer behaviour. Layout (scroll box, flip, 390px
// reflow, contrast) is checked in a browser with the verify-ui steps.
import './dom.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { JSDOM } from 'jsdom';
import { SlotTree, StatusTable, Term, StatusPill, StatTile, StatusCard } from '@gemsforge/ui';

const require = createRequire(import.meta.url);
const css = readFileSync(require.resolve('@gemsforge/tokens/components.css'), 'utf8');
const render = (el) => new JSDOM(`<body>${renderToString(el)}</body>`).window.document.body;
const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();

async function mount(el) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(el));
  return { host, unmount: async () => { await act(async () => root.unmount()); host.remove(); } };
}
const key = (k, target) => act(async () => target.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })));

test('Term links the word to its tooltip and shows the example line', () => {
  const body = render(h(Term, { definition: 'Where the code runs.', example: 'A Worker' }, 'Hosting'));
  const word = body.querySelector('button.gf-term__word');
  const tip = body.querySelector('.gf-term__tip');
  assert.equal(word.getAttribute('type'), 'button');
  assert.equal(tip.getAttribute('role'), 'tooltip');
  assert.equal(word.getAttribute('aria-describedby'), tip.id);
  assert.equal(text(word), 'Hosting', 'the definition is not part of the word\'s name');
  assert.equal(text(tip.querySelector('.gf-term__example')), 'Example: A Worker');
  assert.equal(render(h(Term, { definition: 'D' }, 'W')).querySelector('.gf-term__example'), null);
  assert.equal(body.querySelector('.gf-term').hasAttribute('data-ready'), false, 'server markup relies on CSS hover and focus');
});

test('Term opens on focus, hover and tap, and closes on Escape, blur and a tap elsewhere', async () => {
  const { host, unmount } = await mount(h(Term, { definition: 'Where the code runs.' }, 'Hosting'));
  const term = host.querySelector('.gf-term');
  const word = term.querySelector('button');
  assert.equal(term.hasAttribute('data-ready'), true);
  await act(async () => word.focus());
  assert.equal(term.hasAttribute('data-open'), true, 'focus opens');
  assert.ok(term.querySelector('.gf-term__tip').style.top !== '', 'placed with fixed coordinates');
  await key('Escape', word);
  assert.equal(term.hasAttribute('data-open'), false, 'Escape closes');
  assert.equal(document.activeElement, word, 'focus stays on the word');
  await act(async () => word.click());
  assert.equal(term.hasAttribute('data-open'), true, 'tap opens');
  await act(async () => word.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true })));
  await act(async () => word.click());
  assert.equal(term.hasAttribute('data-open'), false, 'a second tap on the focused word closes it');
  await act(async () => word.click());
  await act(async () => document.body.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true })));
  assert.equal(term.hasAttribute('data-open'), false, 'a tap elsewhere closes');
  await act(async () => word.click());
  await act(async () => word.blur());
  assert.equal(term.hasAttribute('data-open'), false, 'blur closes');
  await act(async () => term.dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true, relatedTarget: document.body })));
  assert.equal(term.hasAttribute('data-open'), true, 'hover opens');
  await key('Escape', document.body);
  assert.equal(term.hasAttribute('data-open'), false, 'Escape closes a hovered tip');
  await unmount();
});

test('Term flips above the word when there is no room below', async () => {
  const { host, unmount } = await mount(h(Term, { definition: 'D' }, 'W'));
  const term = host.querySelector('.gf-term');
  const word = term.querySelector('button');
  const tip = term.querySelector('.gf-term__tip');
  word.getBoundingClientRect = () => ({ top: window.innerHeight - 30, bottom: window.innerHeight - 10, left: 20, right: 60, width: 40, height: 20 });
  Object.defineProperty(tip, 'offsetHeight', { value: 80 });
  Object.defineProperty(tip, 'offsetWidth', { value: 200 });
  await act(async () => word.focus());
  assert.equal(term.getAttribute('data-place'), 'top');
  assert.equal(tip.style.top, `${window.innerHeight - 30 - 80 - 6}px`);
  await unmount();
});

const columns = [{ label: 'Choice' }, { label: 'Status' }, { label: 'To fix', num: true, definition: 'Open items.' }];
const rows = [
  { header: 'Hosting', tone: 'ok', cells: ['Workers', { value: 'Chosen', pill: 'ok' }, { value: 0, tone: 'broken' }] },
  { header: 'Search', tone: 'watch', word: 'Open', cells: [{ value: 'Undecided', definition: 'Two options left.', example: 'Pagefind' }, 'Open', { value: 3, tone: 'watch' }] },
  { header: 'Theme', cells: ['Forest', 'Proposed', 0] },
  { header: 'Odd', tone: 'bogus', cells: [] },
];

test('StatusTable marks each row by tone with a word, a row header and toned number cells', () => {
  const body = render(h(StatusTable, { caption: 'Slots', rowHeader: 'Slot', columns, rows, showKey: true }));
  const wrap = body.querySelector('.gf-status-table-wrap');
  const table = wrap.querySelector('table.gf-status-table');
  assert.equal(wrap.getAttribute('role'), 'region');
  assert.equal(wrap.getAttribute('tabindex'), '0');
  assert.equal(wrap.getAttribute('aria-labelledby'), table.querySelector('caption').id);
  assert.equal(text(body.querySelector('.gf-status-table__hint')), 'Swipe sideways to see all');
  const trs = [...table.querySelectorAll('tbody tr')];
  assert.deepEqual(trs.map((r) => r.className), ['gf-status-table__row gf-st-ok', 'gf-status-table__row gf-st-watch', 'gf-status-table__row gf-st-neutral', 'gf-status-table__row gf-st-watch']);
  assert.equal(trs[0].firstElementChild.tagName, 'TH');
  assert.equal(trs[0].firstElementChild.getAttribute('scope'), 'row');
  assert.deepEqual(trs.map((r) => text(r.querySelector('.gf-status-table__word'))), ['On track', 'Open', 'Proposed', 'Needs a look'], 'no tone is neutral; an unknown tone reads as watch');
  assert.equal(text(trs[0].firstElementChild), 'Hosting, On track', 'the word is read after a separator');
  const zero = trs[0].querySelectorAll('td')[2];
  assert.equal(zero.className, 'gf-status-table__num gf-st-broken');
  assert.equal(text(zero), '0, Broken');
  assert.match(trs[0].querySelector('td .gf-status-pill').className, /gf-st-ok/);
  assert.equal(trs[1].querySelector('td .gf-term__word').textContent, 'Undecided');
  assert.equal(table.querySelector('thead th.gf-status-table__num .gf-term__word').textContent, 'To fix');
  assert.equal(trs[3].querySelectorAll('td').length, 3, 'missing cells are filled so columns line up');
  assert.deepEqual([...body.querySelectorAll('.gf-status-table__key li')].map((li) => [li.className, text(li)]), [['gf-st-ok', 'On track'], ['gf-st-watch', 'Needs a look'], ['gf-st-neutral', 'Proposed']]);
});

test('StatusTable groups rows under dark header rows with a count, hides row words on request, and has an empty state', () => {
  const body = render(h(StatusTable, { caption: 'Slots', captionHidden: true, rowHeader: 'Slot', columns, rowWords: 'hidden', countWord: 'slots', groups: [{ name: 'Build', rows: rows.slice(0, 2) }, { name: 'Empty', rows: [] }, { name: 'Look', rows: rows.slice(2, 3) }] }));
  const groups = [...body.querySelectorAll('.gf-status-table__group th')];
  assert.deepEqual(groups.map(text), ['Build 2 slots', 'Look 1 slots']);
  assert.equal(groups[0].getAttribute('scope'), 'rowgroup');
  assert.equal(groups[0].getAttribute('colspan'), '4');
  assert.equal(body.querySelectorAll('tbody').length, 2, 'empty groups are left out');
  assert.equal(body.querySelector('caption').className, 'gf-visually-hidden');
  assert.equal(body.querySelector('.gf-status-table__word'), null);
  assert.equal(text(body.querySelector('tbody tr:nth-child(2) th')), 'Hosting, On track');
  assert.equal(body.querySelector('.gf-status-table__key'), null);
  assert.equal(text(render(h(StatusTable, { caption: 'C', rowHeader: 'R', columns, rows: [] }))), 'Nothing to compare yet.');
  assert.equal(text(render(h(StatusTable, { caption: 'C', rowHeader: 'R', columns, groups: [{ name: 'A', rows: [] }], empty: 'No slots.' }))), 'No slots.');
});

const branches = [
  { name: 'Build', slots: [{ name: 'Hosting', tone: 'ok', chosen: 'Cloudflare Workers' }, { name: 'Search', tone: 'watch' }] },
  { name: 'Look', slots: [{ name: 'Theme', chosen: 'Forest', example: 'Dark band header' }, { name: 'Fonts', tone: 'broken', word: 'Licence needed' }, { name: 'Icons', tone: 'ok', word: '' }] },
];

test('SlotTree draws a root, named branches and toned chips with words and tooltips', () => {
  const tree = render(h(SlotTree, { root: 'Sample notebook', label: 'Project slots', branches })).firstElementChild;
  assert.equal(tree.tagName, 'SECTION');
  assert.equal(tree.getAttribute('aria-label'), 'Project slots');
  assert.match(tree.getAttribute('style'), /--gf-slot-branches:\s*2/);
  assert.equal(text(tree.querySelector('.gf-slot-tree__root')), 'Sample notebook');
  assert.deepEqual([...tree.querySelectorAll('h3.gf-slot-tree__label')].map(text), ['Build', 'Look']);
  assert.equal(tree.querySelectorAll('.gf-slot-tree__slots')[1].getAttribute('aria-label'), 'Look');
  const slots = [...tree.querySelectorAll('.gf-slot-tree__slot')];
  assert.deepEqual(slots.map((s) => s.className.replace('gf-slot-tree__slot ', '')), ['gf-st-ok', 'gf-st-watch', 'gf-st-neutral', 'gf-st-broken', 'gf-st-ok']);
  assert.deepEqual(slots.map((s) => text(s.querySelector('button.gf-slot-tree__chip'))), ['Hosting · Chosen', 'Search · Open', 'Theme · Proposed', 'Fonts · Licence needed', 'Icons, Chosen'], 'an empty word still reads the tone');
  assert.deepEqual(slots.map((s) => text(s.querySelector('.gf-term__def'))), ['Cloudflare Workers', 'Nothing chosen yet.', 'Forest', 'Nothing chosen yet.', 'Nothing chosen yet.']);
  assert.equal(text(slots[2].querySelector('.gf-term__example')), 'Example: Dark band header');
  const four = render(h(SlotTree, { root: 'R', label: 'L', headingLevel: 2, toneWords: { watch: 'To pick' }, branches: [...branches, ...branches, { name: 'More', slots: [] }].map((b, i) => ({ ...b, name: `${b.name}${i}` })) }));
  assert.match(four.querySelector('section').getAttribute('style'), /--gf-slot-branches:\s*4/, 'columns stop at 4');
  assert.equal(four.querySelectorAll('h2').length, 5);
  assert.equal(text(four.querySelectorAll('.gf-slot-tree__chip')[1]), 'Search · To pick');
  assert.equal(text(render(h(SlotTree, { root: 'R', label: 'L', branches: [] }))), 'No slots yet.');
});

test('the styles give chips a 44px target, rows a 4px status border, and keep the table scrolling in its own box', () => {
  const block = (sel) => css.slice(css.indexOf(sel), css.indexOf('}', css.indexOf(sel)));
  assert.match(block('.gf-slot-tree__chip {'), /min-height: var\(--target-min\)/);
  assert.match(block('.gf-status-table__row > th {'), /border-left: 4px var\(--gf-st-line\) var\(--gf-st\)/);
  assert.match(block('.gf-status-table-wrap {'), /overflow-x: auto/);
  assert.match(block('.gf-st-neutral {'), /--gf-st-line: solid/);
  assert.match(block('.gf-term[data-ready][data-open] > .gf-term__tip {'), /position: fixed/, 'an open tip is not clipped by a scrolling table');
  assert.match(block('.gf-term__word {'), /text-decoration: underline dotted/);
  assert.match(block('.gf-slot-tree__word {'), /white-space: pre-wrap/, 'a long slot word wraps');
  assert.doesNotMatch(block('.gf-term__tip {'), /pointer-events: none/, 'the pointer can move onto the tip');
  assert.match(block('.gf-term__tip::before {'), /height: 8px/, 'the gap to the word is bridged');
});

test('density="compact" adds gf-compact to each notebook part, and the CSS defines the compact size', () => {
  const tree = render(h(SlotTree, { root: 'R', label: 'L', density: 'compact', branches: [{ name: 'B', slots: [{ name: 'Hosting', tone: 'ok' }] }] }));
  assert.ok(tree.querySelector('.gf-slot-tree').classList.contains('gf-compact'));
  const table = render(h(StatusTable, { caption: 'C', rowHeader: 'Slot', columns: [{ label: 'Chosen' }], density: 'compact', rows: [{ header: 'Hosting', tone: 'ok', cells: ['A'] }] }));
  assert.ok(table.querySelector('.gf-status-table-set').classList.contains('gf-compact'));
  assert.ok(render(h(Term, { definition: 'D', density: 'compact' }, 'W')).querySelector('.gf-term').classList.contains('gf-compact'));
  assert.ok(render(h(StatusPill, { status: 'ok', density: 'compact' })).querySelector('.gf-status-pill').classList.contains('gf-compact'));
  assert.ok(render(h(StatTile, { value: 3, label: 'L', density: 'compact' })).querySelector('.gf-stat').classList.contains('gf-compact'));
  assert.ok(render(h(StatusCard, { title: 'T', density: 'compact' })).querySelector('.gf-status-card').classList.contains('gf-compact'));
  assert.equal(render(h(Term, { definition: 'D' }, 'W')).querySelector('.gf-compact'), null, 'default adds nothing');
  const block = css.slice(css.indexOf('.gf-compact {'));
  assert.match(block, /--target-min: 24px;/, 'compact targets meet WCAG 2.2 AA (24px)');
  assert.match(block, /--fs-body: 14px;/);
  assert.match(css, /:where\(\.gf-compact\) \.gf-slot-tree__chip \{[^}]*white-space: nowrap;/, 'chips stay on one line');
});
