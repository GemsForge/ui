// IconButton (GemsForge/ui#239): name, tooltip, unavailable states and where the tooltip opens, on the built package.
// Contrast, the focus ring and hovering are checked in a browser (Storybook smoke and the PR).
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { window } from './dom.mjs';

const { act, createElement: h, createRef } = await import('react');
const { createRoot } = await import('react-dom/client');
const { IconButton } = await import('@gemsforge/ui');

const css = readFileSync(createRequire(import.meta.url).resolve('@gemsforge/tokens/components.css'), 'utf8');
const icon = h('svg', { viewBox: '0 0 20 20' });
let root;
afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
});
async function mount(props, parent = document.body) {
  const host = parent.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(async () => root.render(h(IconButton, { icon, label: 'Copy', ...props })));
  return host.querySelector('button');
}
const key = (el, name) => act(async () => {
  el.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true }));
  el.dispatchEvent(new window.KeyboardEvent('keyup', { key: name, bubbles: true }));
});
const focus = async (el) => {
  await key(document.body, 'Tab');
  await act(async () => el.focus());
};
const tip = () => document.querySelector('[role="tooltip"]');

test('it is named by its label, hides the icon, and never submits a form', async () => {
  const el = await mount({ className: 'mine', id: 'copy' });
  assert.equal(el.getAttribute('aria-label'), 'Copy');
  assert.equal(el.textContent, '');
  assert.equal(el.querySelector('svg').parentElement.getAttribute('aria-hidden'), 'true');
  assert.equal(el.type, 'button');
  assert.equal(el.id, 'copy');
  assert.equal(el.className, 'gf-btn gf-btn--secondary gf-icon-btn mine');
});

test('variant and tone pick the look', async () => {
  assert.match((await mount({ variant: 'quiet', tone: 'primary' })).className, /gf-btn--ghost gf-icon-btn gf-icon-btn--quiet gf-icon-btn--accent$/);
  await act(async () => root.unmount());
  assert.match((await mount({ variant: 'quiet', tone: 'danger' })).className, /gf-btn--ghost-danger gf-icon-btn gf-icon-btn--quiet$/);
});

test('keyboard focus shows the name, Escape hides it, and the focus stays', async () => {
  const el = await mount();
  assert.equal(tip(), null);
  await focus(el);
  assert.equal(tip().textContent, 'Copy');
  assert.equal(tip().className, 'gf-tip');
  await key(el, 'Escape');
  assert.equal(tip(), null);
  assert.equal(document.activeElement, el);
});

test('disabled and loading ignore presses but keep the button in the tab order, with its name', async () => {
  for (const state of [{ disabled: true }, { loading: true }]) {
    const calls = [];
    const el = await mount({ ...state, onPress: () => calls.push(1) });
    assert.equal(el.disabled, false);
    assert.equal(el.getAttribute('aria-disabled'), 'true');
    await act(async () => el.click());
    assert.deepEqual(calls, []);
    await focus(el);
    assert.equal(tip().textContent, 'Copy');
    await act(async () => root.unmount());
  }
});

test('a press reports once, and the ref reaches the button', async () => {
  const calls = [];
  const ref = createRef();
  const el = await mount({ ref, onPress: () => calls.push(1) });
  assert.equal(ref.current, el);
  await act(async () => el.click());
  assert.deepEqual(calls, [1]);
});

test('the tooltip opens inside the nearest themed element, otherwise in the body', async () => {
  for (const [name, value] of [['data-theme', 'espresso'], ['data-mode', 'dark'], ['data-gf-portal', '']]) {
    const part = document.body.appendChild(document.createElement('section'));
    part.setAttribute(name, value);
    await focus(await mount({}, part));
    assert.equal(tip().closest('section'), part, name);
    await act(async () => root.unmount());
  }
  document.documentElement.setAttribute('data-theme', 'forge');
  await focus(await mount());
  assert.ok(document.body.contains(tip()), 'a theme on <html> means the body');
  document.documentElement.removeAttribute('data-theme');
});

test('it is at least 44px wide, and the pointer can move onto the tooltip', () => {
  assert.match(css, /\.gf-icon-btn \{\s*min-width: var\(--target-min\);/);
  assert.doesNotMatch(css.match(/\.gf-tip \{[^}]*\}/)[0], /pointer-events/);
});
