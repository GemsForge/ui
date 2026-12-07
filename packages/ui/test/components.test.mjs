// Base components (GemsForge/ui#7): markup, ARIA and behaviour from each contract, in jsdom.
// jsdom has no modal <dialog>, layout or contrast: inertness, real Escape, touch targets and contrast are
// checked in a browser before each PR (see the PR's verification notes).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import { createElement as h, act, useRef, useState } from 'react';
import { renderToString } from 'react-dom/server';
import { Button, Card, Dialog, Tag, TextField } from '@gemsforge/ui';
import { loadContracts } from '@gemsforge/ui/contracts';

const require = createRequire(import.meta.url);
const css = readFileSync(require.resolve('@gemsforge/tokens/components.css'), 'utf8');
const contracts = loadContracts(new URL('../contracts/', import.meta.url).pathname);
const parse = (html) => new JSDOM(html).window.document.body.firstElementChild;
const render = (el) => parse(renderToString(el));

let dom;
let createRoot;
before(async () => {
  dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://example.test/', pretendToBeVisual: true });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  ({ createRoot } = await import('react-dom/client'));
});
after(() => {
  delete globalThis.window;
  delete globalThis.document;
});

async function mount(el) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(el));
  return { host, root, unmount: () => act(async () => root.unmount()) };
}

test('every component has a contract and every class it renders exists in components.css', () => {
  for (const name of ['Button', 'TextField', 'Card', 'Dialog', 'Tag']) assert.ok(contracts.has(name), `${name} contract`);
  const samples = [
    h(Button, { variant: 'outline', tone: 'danger', size: 'lg', fullWidth: true, loading: true, startIcon: '+' }, 'x'),
    h(Button, { variant: 'ghost', tone: 'danger' }, 'x'),
    h(TextField, { label: 'x', hint: 'h', error: 'e', required: true, width: 'short', showLabel: false }),
    h(Card, { title: 't', hint: 'h', lead: 'l', variant: 'quiet' }, 'c'),
    h(Tag, { tone: 'warn', onRemove() {} }, 'x'),
  ];
  const classes = new Set(samples.flatMap((el) => [...renderToString(el).matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(' '))));
  for (const name of ['gf-dialog', 'gf-dialog__inner', 'gf-dialog__header', 'gf-dialog__title', 'gf-dialog__close', 'gf-dialog__description', 'gf-dialog__body', 'gf-dialog__actions', 'gf-dialog--sm', 'gf-dialog--lg', 'gf-dialog--danger']) classes.add(name);
  for (const c of classes) assert.ok(css.includes(`.${c}`), `components.css has .${c}`);
});

test('Button renders every variant and tone from its contract', () => {
  const { variants, tones } = contracts.get('Button').contract;
  for (const variant of variants.options) {
    for (const tone of tones.options) {
      const el = render(h(Button, { variant, tone }, 'Save'));
      assert.equal(el.tagName, 'BUTTON');
      assert.equal(el.getAttribute('type'), 'button', 'never submits by accident');
      assert.match(el.className, /^gf-btn\b/);
    }
  }
  assert.equal(render(h(Button, null, 'Save')).className, 'gf-btn', 'solid primary is the plain .gf-btn');
  assert.match(render(h(Button, { size: 'lg' }, 'Go')).className, /gf-btn--lg/);
});

test('Button: href, loading, disabled, toggle and icon-only follow the contract', async () => {
  const link = render(h(Button, { href: '/work' }, 'See work'));
  assert.equal(link.tagName, 'A');
  assert.equal(link.getAttribute('href'), '/work');

  const busy = render(h(Button, { loading: true }, 'Saving'));
  assert.equal(busy.getAttribute('aria-busy'), 'true');
  assert.equal(busy.hasAttribute('disabled'), false, 'loading stays focusable');
  assert.ok(busy.querySelector('.gf-spinner[aria-hidden="true"]'));
  assert.equal(busy.textContent, 'Saving', 'keeps its label');

  assert.equal(render(h(Button, { disabled: true }, 'x')).hasAttribute('disabled'), true);
  assert.equal(render(h(Button, { pressed: true }, 'Bold')).getAttribute('aria-pressed'), 'true');
  assert.equal(render(h(Button, { pressed: false }, 'Bold')).getAttribute('aria-pressed'), 'false');
  const iconOnly = render(h(Button, { label: 'Close', startIcon: '×' }));
  assert.equal(iconOnly.getAttribute('aria-label'), 'Close');
  assert.equal(iconOnly.querySelector('.gf-btn__icon').getAttribute('aria-hidden'), 'true');

  let presses = 0;
  const onPress = () => presses++;
  const m = await mount(h('div', null,
    h(Button, { onPress }, 'Go'),
    h(Button, { onPress, loading: true }, 'Busy'),
    h(Button, { onPress, href: '#x', disabled: true }, 'Off link')));
  const [go, busyBtn, offLink] = m.host.querySelectorAll('button, a');
  await act(async () => { go.click(); busyBtn.click(); offLink.click(); });
  assert.equal(presses, 1, 'loading and disabled ignore presses');
  assert.equal(offLink.getAttribute('aria-disabled'), 'true');
  await m.unmount();
});

test('Button: focusableWhenDisabled (or aria-disabled) keeps it focusable and ignores presses', async () => {
  const soft = render(h(Button, { disabled: true, focusableWhenDisabled: true }, 'Send'));
  assert.equal(soft.hasAttribute('disabled'), false, 'no native disabled, so it stays a tab stop');
  assert.equal(soft.getAttribute('aria-disabled'), 'true');
  const passed = render(h(Button, { 'aria-disabled': true }, 'Send'));
  assert.equal(passed.hasAttribute('disabled'), false);
  assert.equal(passed.getAttribute('aria-disabled'), 'true');
  assert.equal(render(h(Button, { focusableWhenDisabled: true }, 'Send')).hasAttribute('aria-disabled'), false, 'only applies with disabled');

  let presses = 0;
  let submits = 0;
  const m = await mount(h('form', { onSubmit: (e) => { e.preventDefault(); submits++; } },
    h(Button, { onPress: () => presses++, disabled: true, focusableWhenDisabled: true, type: 'submit' }, 'Soft'),
    h(Button, { onPress: () => presses++, 'aria-disabled': 'true' }, 'Passed')));
  const [softBtn, passedBtn] = m.host.querySelectorAll('button');
  softBtn.focus();
  assert.equal(document.activeElement, softBtn, 'focusable');
  await act(async () => { softBtn.click(); passedBtn.click(); });
  assert.equal(presses, 0, 'presses are ignored');
  assert.equal(submits, 0, 'a soft-disabled submit button does not submit');
  await m.unmount();
});

test('Button: a disabled or loading link drops its href and stays a focusable link', () => {
  for (const props of [{ disabled: true }, { loading: true }]) {
    const link = render(h(Button, { href: '/work', ...props }, 'See work'));
    assert.equal(link.tagName, 'A');
    assert.equal(link.hasAttribute('href'), false, 'no href, so middle-click cannot open it');
    assert.equal(link.getAttribute('role'), 'link');
    assert.equal(link.getAttribute('aria-disabled'), 'true');
    assert.equal(link.getAttribute('tabindex'), '0');
  }
  const live = render(h(Button, { href: '/work' }, 'See work'));
  assert.equal(live.hasAttribute('role'), false);
  assert.equal(live.hasAttribute('aria-disabled'), false);
});

test('TextField ties label, hint and error to the control', async () => {
  const field = render(h(TextField, { label: 'Email', kind: 'email', hint: 'For receipts', error: 'Enter an email address like name@example.com.', required: true, id: 'em' }));
  const input = field.querySelector('input');
  assert.equal(field.querySelector('label').getAttribute('for'), 'em');
  assert.equal(input.id, 'em');
  assert.equal(input.getAttribute('type'), 'email');
  assert.equal(input.getAttribute('autocomplete'), 'email');
  assert.equal(input.getAttribute('aria-invalid'), 'true');
  assert.equal(input.getAttribute('aria-describedby'), 'em-hint em-error');
  assert.equal(field.querySelector('#em-error').getAttribute('role'), 'alert');
  assert.equal(input.hasAttribute('required'), true, 'native required, no aria-required');
  assert.equal(input.hasAttribute('aria-required'), false);
  assert.equal(field.querySelector('.gf-required').getAttribute('aria-hidden'), 'true');

  assert.equal(render(h(TextField, { label: 'Phone', kind: 'phone' })).querySelector('input').getAttribute('type'), 'tel');
  assert.equal(render(h(TextField, { label: 'Notes', multiline: true })).querySelector('textarea').className, 'gf-input');
  const hidden = render(h(TextField, { label: 'Search', showLabel: false }));
  assert.match(hidden.querySelector('label').className, /gf-visually-hidden/, 'hidden label stays the name');
  assert.equal(render(h(TextField, { label: 'x', readOnly: true })).querySelector('input').hasAttribute('readonly'), true);

  const seen = [];
  function Controlled() {
    const [v, setV] = useState('');
    return h(TextField, { label: 'Name', value: v, onChange: (x) => { seen.push(x); setV(x); } });
  }
  const m = await mount(h(Controlled));
  const el = m.host.querySelector('input');
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, 'Ada');
    el.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  assert.deepEqual(seen, ['Ada'], 'onChange gets the value, not the event');
  assert.equal(el.value, 'Ada');
  await m.unmount();
});

test('Card is a named region when it has a title, and plain otherwise', () => {
  const card = render(h(Card, { title: 'Settings', hint: 'Saved automatically', titleLevel: 3 }, 'Body'));
  assert.equal(card.tagName, 'SECTION');
  const heading = card.querySelector('h3.gf-card__title');
  assert.equal(card.getAttribute('aria-labelledby'), heading.id);
  assert.ok(card.querySelector('.gf-hint'));
  const plain = render(h(Card, null, 'Body'));
  assert.equal(plain.tagName, 'DIV');
  assert.equal(plain.hasAttribute('aria-labelledby'), false);
  const item = render(h(Card, { as: 'li', title: 'Row' }, 'x'));
  assert.equal(item.tagName, 'LI');
  assert.equal(item.hasAttribute('aria-labelledby'), false, 'no name on a non-landmark element');
  assert.match(render(h(Card, { variant: 'featured' }, 'x')).className, /gf-card--featured/);
});

test('Tag is text, or a named button when removable', async () => {
  const tag = render(h(Tag, { tone: 'ok' }, 'Paid'));
  assert.equal(tag.tagName, 'SPAN');
  assert.equal(tag.className, 'gf-badge gf-tag gf-badge--ok');
  let removed = 0;
  const m = await mount(h(Tag, { onRemove: () => removed++ }, 'Open'));
  const button = m.host.querySelector('button');
  assert.equal(button.getAttribute('type'), 'button');
  assert.equal(button.getAttribute('aria-label'), 'Remove Open');
  assert.equal(button.querySelector('[aria-hidden="true"]').textContent, '×');
  await act(async () => button.click());
  assert.equal(removed, 1);
  await m.unmount();
});

test('Tag: a removable tag with non-text children needs removeLabel', (t) => {
  assert.equal(render(h(Tag, { onRemove() {} }, 3)).getAttribute('aria-label'), 'Remove 3');
  assert.equal(render(h(Tag, { onRemove() {}, removeLabel: 'Clear filter' }, h('b', null, 'Open'))).getAttribute('aria-label'), 'Clear filter');
  const warn = t.mock.method(console, 'warn', () => {});
  const named = render(h(Tag, { onRemove() {} }, h('b', null, 'Open'))).getAttribute('aria-label');
  assert.equal(named, 'Remove');
  assert.doesNotMatch(named, /object/);
  assert.equal(warn.mock.callCount(), 1);
  assert.match(warn.mock.calls[0].arguments[0], /removeLabel/);
});

test('Tag: a disabled removable tag ignores presses', async () => {
  let removed = 0;
  const m = await mount(h(Tag, { onRemove: () => removed++, disabled: true }, 'Open'));
  const button = m.host.querySelector('button');
  assert.equal(button.disabled, true);
  await act(async () => button.click());
  assert.equal(removed, 0);
  await m.unmount();
});

test('Dialog is labelled, focuses inside, closes through onClose and returns focus', async () => {
  function Harness() {
    const [open, setOpen] = useState(false);
    const cancel = useRef(null);
    return h('div', null,
      h('button', { id: 'opener', onClick: () => setOpen(true) }, 'Delete…'),
      h(Dialog, {
        open, onClose: () => setOpen(false), tone: 'danger', title: 'Delete this client?', description: "This can't be undone.",
        initialFocus: cancel,
        actions: [h(Button, { key: 'c', ref: cancel, variant: 'outline', tone: 'neutral', onPress: () => setOpen(false) }, 'Cancel'), h(Button, { key: 'd', tone: 'danger' }, 'Delete client')],
      }));
  }
  const m = await mount(h(Harness));
  const opener = m.host.querySelector('#opener');
  const dialog = m.host.querySelector('dialog');
  assert.equal(dialog.hasAttribute('open'), false);
  opener.focus();
  await act(async () => opener.click());
  assert.equal(dialog.hasAttribute('open'), true);
  assert.match(dialog.className, /gf-dialog--danger/);
  const title = dialog.querySelector('h2');
  assert.equal(dialog.getAttribute('aria-labelledby'), title.id);
  assert.equal(title.textContent, 'Delete this client?');
  assert.equal(document.getElementById(dialog.getAttribute('aria-describedby')).textContent, "This can't be undone.");
  assert.equal(document.activeElement.textContent, 'Cancel', 'initialFocus wins');
  assert.equal(dialog.querySelector('.gf-dialog__close').getAttribute('aria-label'), 'Close');

  // Escape fires "cancel" on a modal <dialog>; the component keeps it controlled.
  const cancelEvent = new window.Event('cancel', { cancelable: true });
  await act(async () => dialog.dispatchEvent(cancelEvent));
  assert.equal(cancelEvent.defaultPrevented, true);
  assert.equal(dialog.hasAttribute('open'), false, 'onClose closed it');
  assert.equal(document.activeElement, opener, 'focus returns to the opener');

  await act(async () => opener.click());
  await act(async () => dialog.querySelector('.gf-dialog__close').click());
  assert.equal(dialog.hasAttribute('open'), false, 'the close button closes it');
  await m.unmount();
});

test('a non-dismissible Dialog ignores Escape and has no close button', async () => {
  let closes = 0;
  const m = await mount(h(Dialog, { open: true, dismissible: false, onClose: () => closes++, title: 'Saving…' }, h('p', null, 'Please wait.')));
  const dialog = m.host.querySelector('dialog');
  assert.equal(dialog.querySelector('.gf-dialog__close'), null);
  await act(async () => dialog.dispatchEvent(new window.Event('cancel', { cancelable: true })));
  assert.equal(closes, 0);
  assert.equal(dialog.hasAttribute('open'), true);
  await m.unmount();
});
