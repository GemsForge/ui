// AppShell sections variant and full screen (GemsForge/ui#130), on the built package in jsdom: grouped navigation,
// the Menu drawer (aria-expanded, focus in and back, Esc, tabbing out), the page-actions slot filled through
// AppShellActions, and full screen by button and Esc. Layout (the drawer below 900px, 44px targets, no sideways
// scroll at 390px, the sticky top bar) is checked in a browser by the catalog smokes and the PR's evidence.
import './dom.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createElement as h, act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { AppShell, AppShellActions } from '@gemsforge/ui';
import { loadContracts } from '@gemsforge/ui/contracts';

const require = createRequire(import.meta.url);
const css = readFileSync(require.resolve('@gemsforge/tokens/components.css'), 'utf8');
const contracts = loadContracts(new URL('../contracts/', import.meta.url).pathname);

const item = (label, current = false) => ({ href: `#${label.toLowerCase()}`, label, current });
const groups = [
  { label: 'Content', items: [item('Pages', true), item('Posts'), item('Media'), item('Comments')] },
  { label: 'People', items: [item('Clients'), item('Leads'), item('Team'), item('Inbox')] },
  { label: 'Settings', items: [item('Brand'), item('Billing'), item('Domains'), item('Exports')] },
];
const brand = h('a', { href: '#' }, 'Studio');

async function mount(el) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(el));
  return { host, unmount: async () => { await act(async () => root.unmount()); host.remove(); } };
}
const click = (el) => act(async () => el.click());
const key = (k, target = document.activeElement) =>
  act(async () => target.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })));

test('the contract names the sections variant, the pageActions slot, the new states and Escape', () => {
  const c = contracts.get('AppShell').contract;
  assert.deepEqual(c.variants.options, ['default', 'sections']);
  assert.ok(c.slots.some((s) => s.name === 'pageActions'));
  for (const s of ['menu-open', 'full-screen']) assert.ok(c.states.includes(s), s);
  assert.ok(c.keyboard.some((k) => k.keys.includes('Escape')));
  for (const p of ['variant', 'fullScreen', 'onFullScreenChange', 'fullScreenToggle', 'menuLabel']) assert.ok(c.props.some((x) => x.name === p), p);
});

test('grouped navigation: 12 links under 3 named groups, the sections variant, and a Menu button for the drawer', () => {
  const html = renderToString(h(AppShell, { brand, nav: groups }, h('h1', null, 'Pages')));
  const doc = new window.DOMParser().parseFromString(html, 'text/html');
  const shell = doc.querySelector('.gf-shell');
  assert.ok(shell.classList.contains('gf-shell--sections'));
  assert.equal(shell.dataset.menu, 'closed');
  const nav = doc.querySelector('nav');
  assert.equal(nav.querySelectorAll('a.gf-nav-link').length, 12);
  const named = [...nav.querySelectorAll('[role="group"]')].map((g) => doc.getElementById(g.getAttribute('aria-labelledby')).textContent);
  assert.deepEqual(named, ['Content', 'People', 'Settings']);
  assert.equal(nav.querySelector('[aria-current="page"]').textContent, 'Pages');
  const menu = doc.querySelector('.gf-shell__menu');
  assert.equal(menu.getAttribute('aria-expanded'), 'false');
  assert.equal(menu.getAttribute('aria-controls'), nav.id);
  assert.equal(nav.querySelector('.gf-shell__close').getAttribute('aria-label'), 'Close menu');
  // Focus order: skip link, Menu, brand, then the navigation, then main.
  const order = [...doc.querySelectorAll('a[href], button')].map((el) => el.className || el.textContent);
  assert.deepEqual(order.slice(0, 3), ['gf-skip', 'gf-btn gf-btn--ghost gf-shell__menu', 'Studio']);
  for (const c of new Set([...html.matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(' ')))) assert.ok(css.includes(`.${c}`), `components.css has .${c}`);
});

test('variant: five flat items keep the default tab bar; six or more switch to sections; variant overrides', () => {
  const flat = (n) => Array.from({ length: n }, (_, i) => item(`Item${i}`));
  const cls = (props) => new window.DOMParser().parseFromString(renderToString(h(AppShell, { brand, ...props }, 'x')), 'text/html').querySelector('.gf-shell');
  const five = cls({ nav: flat(5) });
  assert.equal(five.className, 'gf-shell');
  assert.equal(five.querySelector('.gf-shell__menu, .gf-shell__close, .gf-shell__page-actions'), null, 'no new markup in the default variant');
  assert.ok(cls({ nav: flat(6) }).classList.contains('gf-shell--sections'));
  assert.equal(cls({ nav: flat(6), variant: 'default' }).className, 'gf-shell');
  assert.ok(cls({ nav: flat(3), variant: 'sections' }).classList.contains('gf-shell--sections'));
});

test('the drawer opens from Menu with focus on its close button, and Esc closes it with focus back on Menu', async () => {
  const m = await mount(h(AppShell, { brand, nav: groups }, h('h1', null, 'Pages')));
  const shell = m.host.querySelector('.gf-shell');
  const menu = m.host.querySelector('.gf-shell__menu');
  await click(menu);
  assert.equal(shell.dataset.menu, 'open');
  assert.equal(menu.getAttribute('aria-expanded'), 'true');
  assert.ok(m.host.querySelector('.gf-shell__scrim'));
  assert.equal(document.activeElement, m.host.querySelector('.gf-shell__close'));
  await key('Escape');
  assert.equal(shell.dataset.menu, 'closed');
  assert.equal(document.activeElement, menu);
  // The close button and a link close it too; tabbing out of the drawer closes it.
  await click(menu);
  await click(m.host.querySelector('.gf-shell__close'));
  assert.equal(shell.dataset.menu, 'closed');
  assert.equal(document.activeElement, menu);
  await click(menu);
  await click(m.host.querySelector('a[href="#posts"]'));
  assert.equal(shell.dataset.menu, 'closed');
  await click(menu);
  const nav = m.host.querySelector('nav');
  const main = m.host.querySelector('main');
  await act(async () => nav.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true, relatedTarget: main })));
  assert.equal(shell.dataset.menu, 'closed');
  await m.unmount();
});

test('AppShellActions renders a page\'s actions into the top bar slot, from deep inside main', async () => {
  const Page = () => h('section', null, h('h1', null, 'Pages'), h('div', null, h(AppShellActions, null, h('button', { type: 'button' }, 'Save'), h('button', { type: 'button' }, 'Publish'))));
  const m = await mount(h(AppShell, { brand, nav: groups, actions: h('button', { type: 'button' }, 'Account') }, h(Page)));
  const slot = m.host.querySelector('header .gf-shell__page-actions');
  assert.deepEqual([...slot.querySelectorAll('button')].map((b) => b.textContent), ['Save', 'Publish']);
  assert.equal(m.host.querySelector('main').querySelector('button'), null, 'not rendered in the page');
  assert.equal(slot.nextElementSibling.className, 'gf-shell__actions', 'page actions come before the app-wide actions');
  // Outside an AppShell (and in a server render) it renders nothing.
  assert.equal(renderToString(h(AppShellActions, null, 'Save')), '');
  await m.unmount();
});

test('full screen: the toggle hides and restores the navigation, Esc restores it, and focus never drops', async () => {
  const changes = [];
  const m = await mount(h(AppShell, { brand, nav: groups, fullScreenToggle: true, onFullScreenChange: (v) => changes.push(v) }, h('h1', null, 'Pages')));
  const shell = m.host.querySelector('.gf-shell');
  const toggle = m.host.querySelector('.gf-shell__full');
  assert.equal(toggle.getAttribute('aria-pressed'), 'false');
  assert.equal(toggle.textContent, 'Full screen');
  await act(async () => toggle.focus());
  await click(toggle);
  assert.ok(shell.classList.contains('gf-shell--full'));
  assert.equal(m.host.querySelector('nav').hidden, true);
  assert.equal(m.host.querySelector('.gf-shell__menu'), null, 'no Menu button while the navigation is hidden');
  assert.equal(toggle.getAttribute('aria-pressed'), 'true');
  assert.equal(document.activeElement, toggle);
  await key('Escape');
  assert.equal(shell.classList.contains('gf-shell--full'), false);
  assert.equal(m.host.querySelector('nav').hidden, false);
  // An Escape that something inside already handled (a dialog) leaves full screen on.
  await click(toggle);
  await act(async () => {
    const e = new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    e.preventDefault();
    document.body.dispatchEvent(e);
  });
  assert.ok(shell.classList.contains('gf-shell--full'));
  await click(toggle);
  assert.deepEqual(changes, [true, false, true, false]);
  await m.unmount();
});

test('full screen is controllable, and moves focus to main when the navigation it was in hides', async () => {
  function Controlled() {
    const [full, setFull] = useState(false);
    return h(AppShell, { brand, nav: groups, fullScreen: full, onFullScreenChange: setFull, actions: h('button', { type: 'button', onClick: () => setFull(true) }, 'Present') }, h('h1', null, 'Pages'));
  }
  const m = await mount(h(Controlled));
  const link = m.host.querySelector('a[href="#posts"]');
  await act(async () => link.focus());
  await click(m.host.querySelector('header button:not(.gf-shell__menu)'));
  // The click moved focus to the button in a browser; here focus stayed on the link, which now hides.
  assert.equal(m.host.querySelector('nav').hidden, true);
  assert.equal(document.activeElement, m.host.querySelector('main'));
  await key('Escape');
  assert.equal(m.host.querySelector('nav').hidden, false);
  await m.unmount();
});
