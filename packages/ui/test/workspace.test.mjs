// Workspace, EditSurface and EditableText (GemsForge/ui#292) on the built package. Typing, pasting and line breaks in
// a real browser are covered by the Playground story's play function and the PR's browser checks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { JSDOM } from 'jsdom';
import { EditableText, EditSurface, Workspace } from '@gemsforge/ui';

const css = readFileSync(createRequire(import.meta.url).resolve('@gemsforge/tokens/components.css'), 'utf8');
const sections = [{ value: 'page', label: 'Page' }, { value: 'hours', label: 'Hours', badge: '1 to fix' }];
const noop = () => {};

async function mount(element) {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'https://example.test/', pretendToBeVisual: true });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const root = createRoot(document.getElementById('root'));
  const show = (el) => act(async () => root.render(el));
  await show(element);
  return {
    act, show, $: (s) => document.querySelector(s), $$: (s) => [...document.querySelectorAll(s)],
    type: (el, text) => act(async () => { el.textContent = text; el.dispatchEvent(new dom.window.Event('input', { bubbles: true })); }),
    key: async (el, key) => { const e = new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }); await act(async () => { el.dispatchEvent(e); }); return e; },
    done: () => act(async () => root.unmount()),
  };
}

test('Workspace: a named menu marks the chosen section, controls the pane and reports a press', async () => {
  const calls = [];
  const p = await mount(h(Workspace, { label: 'Booking sections', sections, value: 'page', onChange: (v) => calls.push(v), id: 'w' }, 'Content'));
  assert.equal(p.$('nav').getAttribute('aria-label'), 'Booking sections');
  const buttons = p.$$('nav button');
  assert.deepEqual(buttons.map((b) => b.getAttribute('aria-current')), ['true', null]);
  assert.ok(buttons.every((b) => b.type === 'button' && p.$(`[id="${b.getAttribute('aria-controls')}"]`).textContent === 'Content'));
  assert.match(buttons[1].textContent, /Hours.*1 to fix/, 'the badge is in words');
  await p.act(async () => buttons[1].click());
  assert.deepEqual(calls, ['hours']);
  assert.equal(p.$('.gf-workspace').id, 'w');
  await p.done();
});

test('EditSurface: a region named by its title, with a status that is always there to be read out', () => {
  const doc = new JSDOM(renderToStaticMarkup(h(EditSurface, { title: 'Booking page', headingLevel: 3 }, 'x'))).window.document;
  const section = doc.querySelector('section');
  assert.equal(doc.getElementById(section.getAttribute('aria-labelledby')).outerHTML.slice(0, 3), '<h3');
  assert.ok(doc.querySelector('[role="status"]'));
  assert.match(section.textContent, /Click any words to change them/);
});

test('EditableText: a textbox inside its heading, with the words escaped in the server HTML', () => {
  const html = renderToStaticMarkup(h(EditableText, { as: 'h2', label: 'Heading', value: '<b>Hi</b> & bye', onChange: noop, className: 'mine' }));
  const el = new JSDOM(html).window.document.body.firstElementChild;
  assert.equal(el.tagName, 'H2');
  assert.equal(el.className, 'gf-editable mine');
  const box = el.querySelector('[role="textbox"]');
  assert.equal(box.textContent, '<b>Hi</b> & bye');
  assert.equal(box.getAttribute('aria-label'), 'Heading');
  assert.equal(box.getAttribute('contenteditable'), 'plaintext-only');
  const fixed = new JSDOM(renderToStaticMarkup(h(EditableText, { label: 'L', value: 'v', onChange: noop, readOnly: true }))).window.document.querySelector('[role="textbox"]');
  assert.equal(fixed.hasAttribute('contenteditable'), false);
  assert.equal(fixed.getAttribute('aria-readonly'), 'true');
});

test('EditableText: reports plain text, shows what the app holds, and Escape undoes', async () => {
  let value = 'Hello';
  const calls = [];
  const el = () => h(EditableText, { label: 'Heading', value, onChange: (v) => calls.push(v) });
  const p = await mount(el());
  const box = p.$('[role="textbox"]');
  assert.equal(box.getAttribute('contenteditable'), 'true', 'a browser without plaintext-only still edits');
  await p.act(async () => box.focus());
  await p.type(box, 'Refused');
  assert.deepEqual(calls, ['Refused']);
  assert.equal(box.textContent, 'Hello', 'the app kept its value');
  value = 'Hello you';
  await p.show(el());
  assert.equal(box.textContent, 'Hello you');
  const undo = await p.key(box, 'Escape');
  assert.equal(calls.at(-1), 'Hello', 'the text from when it got focus');
  assert.equal(undo.defaultPrevented, true);
  value = 'Hello';
  await p.show(el());
  assert.equal((await p.key(box, 'Escape')).defaultPrevented, false, 'nothing to undo: Escape is left to the page');
  assert.equal((await p.key(box, 'Enter')).defaultPrevented, true, 'no new line');
  value = '';
  await p.show(el());
  assert.equal(box.dataset.placeholder, 'Heading');
  assert.ok('empty' in box.dataset);
  await p.done();
});

test('EditableText: one line stays one line, several lines are kept', async () => {
  for (const [multiline, want] of [[false, 'One two'], [true, 'One\ntwo']]) {
    const calls = [];
    const p = await mount(h(EditableText, { label: 'L', value: '', multiline, onChange: (v) => calls.push(v) }));
    const box = p.$('[role="textbox"]');
    await p.act(async () => { box.innerHTML = 'One<br><b>two</b><br>'; box.dispatchEvent(new window.Event('input', { bubbles: true })); });
    assert.deepEqual(calls, [want]);
    await p.done();
  }
});

test('the styles: the menu follows the frame, and the chosen section shows in forced colours', () => {
  assert.match(css, /@container gf-workspace \(min-width: 640px\)/);
  assert.match(css, /@media \(forced-colors: active\) \{\s*\.gf-workspace__menu button\[aria-current\] \{[^}]*background: Highlight;/);
  assert.match(css, /\.gf-workspace__menu button \{[^}]*min-height: var\(--target-min\)/);
});
