// The loading Button's announcement once the button is gone (GemsForge/ui#245), on the built package.
// How a real browser and axe see it is checked by the messenger's "New email sent" story.
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { window } from './dom.mjs';

const { act, createElement: h } = await import('react');
const { createRoot } = await import('react-dom/client');
const { Button } = await import('@gemsforge/ui');

let root;
const host = document.body.appendChild(document.createElement('div'));
afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  announced().forEach((node) => node.remove());
});
const render = (...children) => act(async () => {
  root ??= createRoot(host);
  root.render(children);
});
const button = (props) => h(Button, { key: 'send', ...props }, 'Send');
const announced = () => [...document.querySelectorAll('[data-live-announcer] [role="log"] > *')];
const labels = () => announced().map((node) => document.getElementById(node.getAttribute('aria-labelledby'))?.textContent);
async function load() {
  await render(button({ loading: false }));
  await act(async () => {
    host.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    host.querySelector('button').focus();
  });
  await render(button({ loading: true }));
}

// Must stay first: React Aria waits 100 ms only before the very first announcement on a page.
test('the first announcement, which comes late, is cleared when the button is already gone', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    const { flushSync } = await import('react-dom');
    root = createRoot(host);
    flushSync(() => root.render(button({ loading: false })));
    flushSync(() => host.querySelector('button').focus());
    flushSync(() => root.render(button({ loading: true })));
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.ok(document.querySelector('[data-live-announcer]'), 'React Aria is about to announce');
    flushSync(() => root.render(null));
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.deepEqual(announced(), []);
  } finally {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  }
});

test('a loading button that stays is announced by its name', async () => {
  await load();
  assert.deepEqual(labels(), ['Send']);
  await render(button({ loading: false }));
  assert.deepEqual(labels(), ['Send', 'Send']);
});

test('its announcements go when it leaves the page, loading or just done', async () => {
  await load();
  await render(null);
  assert.deepEqual(announced(), []);
  await load();
  await render(button({ loading: false }));
  await render(null);
  assert.deepEqual(announced(), []);
});

test('announcements that still have a name, or are plain text, stay', async () => {
  await load();
  const log = announced()[0].parentElement;
  const text = log.appendChild(document.createElement('div'));
  text.textContent = 'Saved';
  const other = log.appendChild(document.createElement('div'));
  other.setAttribute('aria-labelledby', 'gone title');
  await render(h('h2', { key: 'title', id: 'title' }, 'Orders'));
  assert.deepEqual(announced(), [text, other]);
});
