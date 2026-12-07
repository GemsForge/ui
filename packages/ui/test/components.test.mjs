// Base components (GemsForge/ui#7): markup, ARIA and behaviour from each contract, in jsdom.
// The interactive components are built on React Aria Components; these tests drive them the way RAC
// listens (click, keydown/keyup, focus). jsdom has no layout or contrast: touch targets, hit areas, the
// focus ring and contrast are checked in a browser before each PR (see the PR's verification notes).
import './dom.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import { createElement as h, act, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { Button, Card, Dialog, Tag, TagGroup, TextField } from '@gemsforge/ui';
import { loadContracts } from '@gemsforge/ui/contracts';

const require = createRequire(import.meta.url);
const css = readFileSync(require.resolve('@gemsforge/tokens/components.css'), 'utf8');
const contracts = loadContracts(new URL('../contracts/', import.meta.url).pathname);
const parse = (html) => new JSDOM(html).window.document.body.firstElementChild;
const render = (el) => parse(renderToString(el));

async function mount(el) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(el));
  return {
    host,
    root,
    unmount: async () => {
      await act(async () => root.unmount());
      host.remove();
    },
  };
}

/** A key press as RAC hears it: keydown then keyup on the focused element. */
async function press(key, target = document.activeElement) {
  await act(async () => {
    target.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    target.dispatchEvent(new window.KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }));
  });
}

const click = (el) => act(async () => el.click());
const focus = (el) => act(async () => el.focus());
/** Lets React Aria finish deferred work (focus restore runs after an animation frame). */
const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 50)));

test('every component has a contract and every class it renders exists in components.css', async () => {
  for (const name of ['Button', 'TextField', 'Card', 'Dialog', 'Tag', 'TagGroup']) assert.ok(contracts.has(name), `${name} contract`);
  const samples = [
    h(Button, { variant: 'outline', tone: 'danger', size: 'lg', fullWidth: true, loading: true, startIcon: '+' }, 'x'),
    h(Button, { variant: 'ghost', tone: 'danger' }, 'x'),
    h(TextField, { label: 'x', hint: 'h', error: 'e', required: true, width: 'short', showLabel: false }),
    h(Card, { title: 't', hint: 'h', lead: 'l', variant: 'quiet' }, 'c'),
    h(Tag, { tone: 'warn' }, 'x'),
  ];
  const classes = new Set(samples.flatMap((el) => [...renderToString(el).matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(' '))));
  // The dialog and the tag group render in the browser only (a portal, a collection): read their classes from the DOM.
  const m = await mount(h('div', null,
    h(Dialog, { open: true, onClose() {}, title: 't', description: 'd', width: 'sm', tone: 'danger', actions: h('span') }, 'body'),
    h(TagGroup, { label: 'Filters', items: [{ id: 'a', label: 'A', tone: 'accent' }], onRemove() {}, selectionMode: 'multiple' })));
  for (const el of [m.host, document.querySelector('.gf-dialog-overlay')]) {
    for (const node of el.querySelectorAll('[class]')) for (const c of node.className.split(' ')) classes.add(c);
  }
  await m.unmount();
  classes.add('gf-dialog--lg');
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

test('Button: onPress runs on click, Enter and Space; disabled and loading ignore presses', async () => {
  const link = render(h(Button, { href: '/work' }, 'See work'));
  assert.equal(link.tagName, 'A');
  assert.equal(link.getAttribute('href'), '/work');

  const busy = render(h(Button, { loading: true }, 'Saving'));
  assert.equal(busy.getAttribute('aria-disabled'), 'true', 'RAC pending state: aria-disabled, still focusable');
  assert.equal(busy.hasAttribute('data-pending'), true);
  assert.equal(busy.hasAttribute('disabled'), false, 'loading stays focusable');
  assert.ok(busy.querySelector('.gf-spinner[aria-hidden="true"]'));
  assert.equal(busy.textContent, 'Saving', 'keeps its label');

  assert.equal(render(h(Button, { disabled: true }, 'x')).hasAttribute('disabled'), true);
  assert.equal(render(h(Button, { pressed: true }, 'Bold')).getAttribute('aria-pressed'), 'true');
  assert.equal(render(h(Button, { pressed: false }, 'Bold')).getAttribute('aria-pressed'), 'false');
  const iconOnly = render(h(Button, { label: 'Close', startIcon: '×' }));
  assert.equal(iconOnly.getAttribute('aria-label'), 'Close');
  assert.equal(iconOnly.querySelector('.gf-btn__icon').getAttribute('aria-hidden'), 'true');

  const pressed = [];
  const onPress = (name) => () => pressed.push(name);
  const m = await mount(h('div', null,
    h(Button, { onPress: onPress('go') }, 'Go'),
    h(Button, { onPress: onPress('busy'), loading: true }, 'Busy'),
    h(Button, { onPress: onPress('off'), disabled: true }, 'Off'),
    h(Button, { onPress: onPress('link'), href: '#x' }, 'Link'),
    h(Button, { onPress: onPress('off link'), href: '#x', disabled: true }, 'Off link')));
  const [go, busyBtn, off, live, offLink] = m.host.querySelectorAll('button, a');
  await click(go);
  for (const el of [busyBtn, off, offLink]) await click(el);
  assert.deepEqual(pressed, ['go'], 'loading and disabled ignore presses');
  await focus(go);
  await press('Enter');
  await press(' ');
  assert.deepEqual(pressed, ['go', 'go', 'go'], 'Enter and Space press it');
  await focus(busyBtn);
  assert.ok(document.activeElement === busyBtn, 'loading stays focusable');
  await press('Enter');
  assert.equal(pressed.length, 3);
  await click(live);
  assert.equal(pressed.at(-1), 'link', 'a live link presses too');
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
    h(Button, { onPress: () => presses++, 'aria-disabled': 'true' }, 'Passed'),
    h(Button, { onPress: () => presses++, loading: true, type: 'submit' }, 'Busy')));
  const [softBtn, passedBtn, busyBtn] = m.host.querySelectorAll('button');
  await focus(softBtn);
  assert.ok(document.activeElement === softBtn, 'focusable');
  await press('Enter');
  for (const el of [softBtn, passedBtn, busyBtn]) await click(el);
  assert.equal(presses, 0, 'presses are ignored');
  assert.equal(submits, 0, 'a soft-disabled or loading submit button does not submit');
  await m.unmount();
});

test('Button: a disabled or loading link drops its href and stays a focusable link', async () => {
  for (const props of [{ disabled: true }, { loading: true }]) {
    const link = render(h(Button, { href: '/work', ...props }, 'See work'));
    assert.equal(link.tagName, 'A');
    assert.equal(link.hasAttribute('href'), false, 'no href, so no click (middle-click included) can open it');
    assert.equal(link.getAttribute('role'), 'link');
    assert.equal(link.getAttribute('aria-disabled'), 'true');
    assert.equal(link.getAttribute('tabindex'), '0');
  }
  const live = render(h(Button, { href: '/work' }, 'See work'));
  assert.equal(live.hasAttribute('role'), false);
  assert.equal(live.hasAttribute('aria-disabled'), false);
});

test('TextField ties label, hint and error to the control', async () => {
  const m = await mount(h(TextField, { label: 'Email', kind: 'email', hint: 'For receipts', error: 'Enter an email address like name@example.com.', required: true, id: 'em' }));
  const field = m.host.firstElementChild;
  const input = field.querySelector('input');
  assert.equal(field.className, 'gf-field');
  assert.equal(field.querySelector('label').getAttribute('for'), 'em');
  assert.equal(input.id, 'em');
  assert.equal(input.getAttribute('type'), 'email');
  assert.equal(input.getAttribute('autocomplete'), 'email');
  assert.equal(input.getAttribute('aria-invalid'), 'true');
  const described = input.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id));
  assert.deepEqual(described.map((el) => el?.className), ['gf-hint', 'gf-error'], 'hint, then error');
  assert.equal(described[1].textContent, 'Enter an email address like name@example.com.');
  assert.equal(described[1].querySelector('[role="alert"]').textContent, described[1].textContent, 'the error is announced');
  assert.equal(input.hasAttribute('required'), true, 'native required, no aria-required');
  assert.equal(input.hasAttribute('aria-required'), false);
  assert.equal(field.querySelector('.gf-required').getAttribute('aria-hidden'), 'true');
  assert.equal(input.labels[0].textContent, 'Email*');
  await m.unmount();

  const plain = await mount(h(TextField, { label: 'Name' }));
  const plainInput = plain.host.querySelector('input');
  assert.equal(plainInput.hasAttribute('aria-describedby'), false, 'no hint or error: nothing to describe it');
  assert.equal(plainInput.hasAttribute('aria-invalid'), false);
  assert.equal(plain.host.querySelector('.gf-error'), null);
  await plain.unmount();

  assert.equal(render(h(TextField, { label: 'Phone', kind: 'phone' })).querySelector('input').getAttribute('type'), 'tel');
  const notes = await mount(h(TextField, { label: 'Notes', multiline: true }));
  assert.equal(notes.host.querySelector('textarea').className, 'gf-input');
  await notes.unmount();
  const hidden = render(h(TextField, { label: 'Search', showLabel: false }));
  assert.match(hidden.querySelector('label').className, /gf-visually-hidden/, 'hidden label stays the name');
  assert.equal(render(h(TextField, { label: 'x', readOnly: true })).querySelector('input').hasAttribute('readonly'), true);
  assert.equal(render(h(TextField, { label: 'x', disabled: true })).querySelector('input').hasAttribute('disabled'), true);

  const seen = [];
  function Controlled() {
    const [v, setV] = useState('');
    return h(TextField, { label: 'Name', value: v, onChange: (x) => { seen.push(x); setV(x); } });
  }
  const c = await mount(h(Controlled));
  const el = c.host.querySelector('input');
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, 'Ada');
    el.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  assert.deepEqual(seen, ['Ada'], 'onChange gets the value, not the event');
  assert.equal(el.value, 'Ada');
  await c.unmount();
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

test('Tag is plain text in every tone', () => {
  const tag = render(h(Tag, { tone: 'ok' }, 'Paid'));
  assert.equal(tag.tagName, 'SPAN');
  assert.equal(tag.className, 'gf-badge gf-tag gf-badge--ok');
  assert.equal(render(h(Tag, null, 'Draft')).className, 'gf-badge gf-tag');
  assert.equal(render(h(Tag, { onRemove() {} }, 'x')).hasAttribute('onremove'), false, 'no removable mode: use TagGroup');
});

function Filters({ initial = ['Open', 'Paid', 'Late'], onRemoved = () => {}, ...props }) {
  const [items, setItems] = useState(initial.map((label) => ({ id: label.toLowerCase(), label })));
  return h(TagGroup, {
    label: 'Active filters',
    items,
    tone: 'accent',
    onRemove: (keys) => {
      onRemoved([...keys]);
      setItems((list) => list.filter((item) => !keys.has(item.id)));
    },
    ...props,
  });
}

test('TagGroup: a labelled grid of removable tags; Delete, Backspace and the remove button remove', async () => {
  const removed = [];
  const m = await mount(h(Filters, { onRemoved: (keys) => removed.push(...keys) }));
  const grid = m.host.querySelector('[role="grid"]');
  assert.equal(grid.className, 'gf-tag-list');
  assert.equal(document.getElementById(grid.getAttribute('aria-labelledby')).textContent, 'Active filters');
  const rows = () => [...grid.querySelectorAll('[role="row"]')];
  assert.deepEqual(rows().map((r) => r.textContent.replace('×', '')), ['Open', 'Paid', 'Late']);
  assert.equal(rows()[0].className, 'gf-badge gf-tag gf-badge--accent');

  const remove = rows()[0].querySelector('button.gf-tag__remove');
  assert.equal(remove.getAttribute('aria-label'), 'Remove');
  const name = remove.getAttribute('aria-labelledby').split(' ').map((id) => document.getElementById(id).getAttribute('aria-label')).join(' ');
  assert.equal(name, 'Remove Open', 'the remove button is named "Remove <tag>"');
  assert.equal(remove.querySelector('[aria-hidden="true"]').textContent, '×');
  assert.equal(remove.getAttribute('tabindex'), '-1', 'out of the tab order: the group is one tab stop, Delete removes');

  await click(remove);
  assert.deepEqual(removed, ['open'], 'the remove button removes its tag');

  await focus(rows()[0]);
  assert.ok(document.activeElement === rows()[0], 'the first tag has focus');
  await press('ArrowRight');
  assert.ok(document.activeElement === rows()[1], 'arrow keys move between tags');
  await press('Delete');
  assert.deepEqual(removed, ['open', 'late'], 'Delete removes the focused tag');
  assert.deepEqual(rows().map((r) => r.textContent.replace('×', '')), ['Paid']);
  assert.ok(document.activeElement === rows()[0], 'focus moves to the remaining tag');
  await press('Backspace');
  assert.deepEqual(removed, ['open', 'late', 'paid'], 'Backspace removes too');
  await m.unmount();
});

test('TagGroup: selectable tags toggle with Space and report aria-selected', async () => {
  const changes = [];
  const m = await mount(h('div', null,
    h('button', { id: 'before' }, 'before'),
    h(TagGroup, { label: 'Kinds', selectionMode: 'multiple', onSelectionChange: (keys) => changes.push([...keys]), items: [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }] })));
  const rows = [...m.host.querySelectorAll('[role="row"]')];
  assert.equal(rows[0].className, 'gf-badge gf-tag gf-tag--selectable');
  await focus(rows[0]);
  await press(' ');
  assert.deepEqual(changes, [['a']]);
  assert.equal(rows[0].getAttribute('aria-selected'), 'true');
  await m.unmount();
});

test('TagGroup: a tag whose label is not text needs textValue, never "[object Object]"', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const m = await mount(h(TagGroup, { label: 'Filters', onRemove() {}, items: [
    { id: 'n', label: 3 },
    { id: 'el', label: h('b', null, 'Open'), textValue: 'Open' },
    { id: 'bare', label: h('b', null, 'Bare') },
  ] }));
  const names = [...m.host.querySelectorAll('[role="row"]')].map((r) => r.getAttribute('aria-label'));
  assert.deepEqual(names, ['3', 'Open', 'bare']);
  assert.ok(names.every((n) => !/object/.test(n)));
  assert.ok(warn.mock.calls.some((c) => /textValue/.test(c.arguments[0])));
  await m.unmount();
});

test('TagGroup: disabled tags ignore removal', async () => {
  const removed = [];
  const m = await mount(h(Filters, { onRemoved: (keys) => removed.push(...keys), disabledKeys: ['paid'] }));
  const paid = [...m.host.querySelectorAll('[role="row"]')][1];
  assert.equal(paid.getAttribute('aria-disabled'), 'true');
  await click(paid.querySelector('button'));
  assert.deepEqual(removed, []);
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
  const find = () => document.querySelector('[role="dialog"]');
  assert.equal(find(), null, 'nothing rendered while closed');
  await focus(opener);
  await click(opener);
  const dialog = find();
  assert.ok(dialog, 'open');
  assert.match(dialog.closest('.gf-dialog').className, /gf-dialog--danger/);
  assert.ok(dialog.closest('.gf-dialog-overlay'));
  const title = dialog.querySelector('h2');
  assert.equal(dialog.getAttribute('aria-labelledby'), title.id);
  assert.equal(title.textContent, 'Delete this client?');
  assert.equal(document.getElementById(dialog.getAttribute('aria-describedby')).textContent, "This can't be undone.");
  assert.equal(document.activeElement.textContent, 'Cancel', 'initialFocus wins');
  assert.equal(dialog.querySelector('.gf-dialog__close').getAttribute('aria-label'), 'Close');
  assert.equal(m.host.getAttribute('aria-hidden'), 'true', 'the page behind is hidden from assistive technology');

  await press('Escape');
  assert.equal(find(), null, 'Escape closed it through onClose');
  await settle();
  assert.ok(document.activeElement === opener, 'focus returns to the opener');

  await click(opener);
  await click(find().querySelector('.gf-dialog__close'));
  assert.equal(find(), null, 'the close button closes it');
  await settle();
  assert.ok(document.activeElement === opener, 'focus returns to the opener again');
  await m.unmount();
});

test('Dialog focuses itself when there is no initialFocus, and closeLabel names the close button', async () => {
  const m = await mount(h(Dialog, { open: true, onClose() {}, title: 'Notes', closeLabel: 'Fermer' }, h('p', null, 'Text')));
  await settle();
  const dialog = document.querySelector('[role="dialog"]');
  assert.ok(document.activeElement === dialog, `RAC focuses the dialog, so the title is read first (got ${document.activeElement.outerHTML.slice(0, 80)})`);
  assert.equal(dialog.querySelector('.gf-dialog__close').getAttribute('aria-label'), 'Fermer');
  await m.unmount();
});

test('a non-dismissible Dialog ignores Escape and has no close button', async () => {
  let closes = 0;
  const m = await mount(h(Dialog, { open: true, dismissible: false, onClose: () => closes++, title: 'Saving…' }, h('p', null, 'Please wait.')));
  const dialog = document.querySelector('[role="dialog"]');
  assert.ok(dialog.querySelector('.gf-dialog__close') === null, 'no close button');
  await press('Escape', dialog);
  assert.equal(closes, 0);
  assert.ok(document.querySelector('[role="dialog"]'), 'still open');
  await m.unmount();
});
