// Checklist (GemsForge/ui#158) in jsdom: rows, status words, the folded summary and unfolding when a row
// is unticked. Layout (badge beside a wrapping title at 390px) is checked in a browser with verify-ui.
import './dom.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { JSDOM } from 'jsdom';
import { Checklist, checklistSummary } from '@gemsforge/ui';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const require = createRequire(import.meta.url);
const css = readFileSync(require.resolve('@gemsforge/tokens/components.css'), 'utf8');
const render = (el) => new JSDOM(`<body>${renderToString(el)}</body>`).window.document.body;
const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();
const items = (...done) => done.map((d, i) => ({ title: `Step ${i + 1}`, done: d }));

test('rows show a number, the title and a status word; an open list stays open', () => {
  const body = render(h(Checklist, { label: 'Setup steps', items: items(true, false) }));
  const d = body.querySelector('details.gf-checklist');
  assert.ok(d.hasAttribute('open'));
  assert.equal(d.dataset.all, 'no');
  assert.equal(body.querySelector('ol').getAttribute('aria-label'), 'Setup steps');
  const rows = body.querySelectorAll('li.gf-checklist__row');
  assert.equal(rows.length, 2);
  assert.equal(text(rows[0].querySelector('.gf-checklist__num')), '1');
  assert.equal(text(rows[0].querySelector('.gf-checklist__badge')), 'Done');
  assert.ok(rows[0].querySelector('.gf-checklist__badge').classList.contains('gf-st-ok'));
  assert.equal(text(rows[1].querySelector('.gf-checklist__badge')), 'To do');
  assert.ok(rows[0].classList.contains('is-done'));
});

test('every row done folds it to one summary line', () => {
  const body = render(h(Checklist, { items: items(true, true, true), noun: 'setup steps' }));
  const d = body.querySelector('details');
  assert.ok(!d.hasAttribute('open'));
  assert.ok(d.classList.contains('gf-checklist--all-done'));
  assert.equal(text(d.querySelector('.gf-checklist__count')), '3 of 3 setup steps done');
  assert.equal(text(d.querySelector('.gf-checklist__show')), 'Show the steps');
  assert.ok(render(h(Checklist, { items: items(true), defaultOpen: true })).querySelector('details').hasAttribute('open'));
  assert.equal(checklistSummary(items(true, false)), '1 of 2 steps done');
  assert.ok(render(h(Checklist, { items: [] })).querySelector('details').hasAttribute('open'), 'an empty list is not "all done"');
});

test('unticking a row unfolds the list, and ticking the last folds it', async () => {
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  await act(() => root.render(h(Checklist, { items: items(true, true) })));
  const d = el.querySelector('details');
  assert.equal(d.open, false);
  await act(() => root.render(h(Checklist, { items: items(true, false) })));
  assert.equal(d.open, true);
  assert.equal(d.dataset.all, 'no');
  await act(() => root.render(h(Checklist, { items: items(true, true) })));
  assert.equal(d.open, false);
  await act(() => root.unmount());
});

test('folding moves focus to the summary only when focus was inside the list (#171)', async () => {
  const el = document.createElement('div');
  const outside = document.createElement('button');
  document.body.append(outside, el);
  const root = createRoot(el);
  const list = (last) => h(Checklist, { items: [{ title: 'Step 1', done: true }, { title: h('button', { type: 'button' }, 'Step 2'), done: last }] });
  await act(() => root.render(list(false)));
  const inside = el.querySelector('li button');
  const summary = el.querySelector('summary');

  inside.focus();
  await act(() => root.render(list(true)));
  assert.equal(el.querySelector('details').open, false);
  assert.ok(document.activeElement === summary, 'focus was on the ticked step');

  await act(() => root.render(list(false)));
  outside.focus();
  await act(() => root.render(list(true)));
  assert.equal(el.querySelector('details').open, false);
  assert.ok(document.activeElement === outside, 'focus elsewhere on the page is left alone');

  await act(() => root.unmount());
  outside.remove();
  el.remove();
});

test('styles: badge column beside a wrapping title, summary hidden until all done, a --target-min target', () => {
  assert.match(css, /\.gf-checklist__row \{[^}]*grid-template-columns: auto minmax\(0, 1fr\) auto/);
  assert.match(css, /\.gf-checklist > \.gf-checklist__summary \{\s*display: none/);
  assert.match(css, /\.gf-checklist--all-done > \.gf-checklist__summary \{[^}]*min-height: var\(--target-min\)/);
  const block = css.slice(css.indexOf('Checklist (GemsForge/ui#158)'));
  assert.doesNotMatch(block, /:\s*#[0-9a-f]{3,8}\b/i, 'tokens only, no raw hex');
});
