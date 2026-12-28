// SegmentedToggle (GemsForge/ui#227): markup, names, choice and callbacks from the contract, on the built package.
// Click areas, wrapping, contrast and the focus ring are checked in a browser (Storybook smoke and the PR).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SegmentedToggle } from '@gemsforge/ui';

const css = readFileSync(createRequire(import.meta.url).resolve('@gemsforge/tokens/components.css'), 'utf8');
const base = { label: 'Insights period', options: [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }], value: 'week', onChange: () => {} };
const render = (props) => new JSDOM(renderToStaticMarkup(h(SegmentedToggle, { ...base, ...props }))).window.document.body.firstElementChild;
const pressed = (el) => [...el.querySelectorAll('button')].map((b) => b.getAttribute('aria-pressed'));

test('a named group of buttons, with only the chosen one pressed', () => {
  const el = render();
  assert.equal(el.getAttribute('role'), 'group');
  assert.equal(el.getAttribute('aria-label'), 'Insights period');
  const buttons = [...el.querySelectorAll('button')];
  assert.deepEqual(buttons.map((b) => b.textContent), ['Week', 'Month']);
  assert.ok(buttons.every((b) => b.type === 'button'), 'never submits a form');
  assert.deepEqual(pressed(el), ['true', 'false']);
  assert.deepEqual(pressed(render({ value: 'month' })), ['false', 'true']);
});

test('controls points every button at the region; other attributes reach the group', () => {
  assert.ok([...render().querySelectorAll('button')].every((b) => !b.hasAttribute('aria-controls')));
  const el = render({ controls: 'chart', id: 'period', className: 'mine' });
  assert.ok([...el.querySelectorAll('button')].every((b) => b.getAttribute('aria-controls') === 'chart'));
  assert.equal(el.id, 'period');
  assert.equal(el.className, 'gf-segmented mine');
});

test('pressing an option reports its value, the chosen one included, and the app holds the choice', async () => {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'https://example.test/' });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const root = createRoot(document.getElementById('root'));
  const calls = [];
  await act(async () => root.render(h(SegmentedToggle, { ...base, onChange: (v) => calls.push(v) })));
  const [week, month] = document.querySelectorAll('button');
  await act(async () => month.click());
  await act(async () => week.click());
  assert.deepEqual(calls, ['month', 'week']);
  assert.deepEqual(pressed(document.getElementById('root')), ['true', 'false'], 'nothing changes until value does');
  await act(async () => root.unmount());
});

test('the chosen option still stands out in forced colours', () => {
  assert.match(css, /@media \(forced-colors: active\) \{\s*\.gf-segmented button\[aria-pressed='true'\] \{[^}]*background: Highlight;/);
});

test('the click area is 44px high and wrapped rows keep theirs apart', () => {
  assert.match(css, /\.gf-segmented button \{[^}]*position: relative;[^}]*min-height: calc\(var\(--target-min\) - 8px\)/);
  assert.match(css, /\.gf-segmented button::after \{[^}]*inset: -4px 0;/);
  assert.match(css, /\.gf-segmented \{[^}]*flex-wrap: wrap;\s*gap: 8px 2px;/);
});
