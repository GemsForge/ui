// Layout templates (GemsForge/ui#10): AppShell and the page layouts, on the built package. Covers the skip
// link, landmarks and DOM (focus) order, the current-page marks, the one-pane phone view of list and detail,
// the first-run steps, and that breakpoints and widths come from tokens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { AppShell, AuthLayout, BannerHeader, DashboardLayout, FirstRunLayout, ListDetailLayout, SettingsLayout } from '@gemsforge/ui';
import { loadContracts } from '@gemsforge/ui/contracts';

const require = createRequire(import.meta.url);
const css = readFileSync(require.resolve('@gemsforge/tokens/components.css'), 'utf8');
const tokens = JSON.parse(readFileSync(require.resolve('@gemsforge/tokens/tokens.json'), 'utf8'));
const contracts = loadContracts(new URL('../contracts/', import.meta.url).pathname);
const render = (el) => new JSDOM(`<body>${renderToString(el)}</body>`).window.document.body.firstElementChild;
const FOCUSABLE = 'a[href], button, input, [tabindex]:not([tabindex="-1"])';
const nav = [
  { href: '/', label: 'Home', icon: '⌂', current: true },
  { href: '/entries', label: 'Entries' },
  { href: '/settings', label: 'Settings' },
];
const shell = (props = {}) => h(AppShell, { brand: h('a', { href: '/' }, 'Logbook'), actions: h('button', { type: 'button' }, 'Account'), nav, ...props }, h('h1', null, 'Home'), h('a', { href: '/new' }, 'New entry'));
const layoutCss = css.slice(css.indexOf('/* Layouts (GemsForge/ui#10)'), css.indexOf('/* Segmented control'));

test('AppShell has a contract, and every class the layouts render exists in components.css', () => {
  assert.ok(contracts.has('AppShell'));
  const samples = [
    shell(),
    shell({ banner: h(BannerHeader, { variant: 'featured', title: 'Home', titleLevel: 1 }) }),
    h(ListDetailLayout, { title: 't', actions: 'a', list: 'l', detail: 'd', back: 'b' }),
    h(DashboardLayout, { title: 't', lead: 'l', actions: 'a', metrics: 'm' }, 'c'),
    h(SettingsLayout, { title: 't', sections: [{ href: '#a', label: 'A', current: true }] }, 'c'),
    h(AuthLayout, { brand: 'b', title: 't', lead: 'l', footer: 'f' }, 'c'),
    h(FirstRunLayout, { brand: 'b', title: 't', lead: 'l', steps: ['a', 'b'], current: 1, actions: 'x' }, 'c'),
  ];
  const classes = new Set(samples.flatMap((el) => [...renderToString(el).matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(' '))));
  for (const c of classes) assert.ok(css.includes(`.${c}`), `components.css has .${c}`);
});

test('AppShell: skip link first, then banner, navigation and main, in that focus order', () => {
  const el = render(shell());
  const doc = el.ownerDocument;
  const focusable = [...el.querySelectorAll(FOCUSABLE)];
  assert.equal(focusable[0].className, 'gf-skip');
  assert.equal(focusable[0].getAttribute('href'), '#main');
  assert.deepEqual([...el.children].map((c) => c.tagName), ['A', 'HEADER', 'NAV', 'MAIN'], 'one DOM order at every width');
  assert.deepEqual(focusable.map((f) => f.textContent), ['Skip to main content', 'Logbook', 'Account', '⌂Home', 'Entries', 'Settings', 'New entry']);
  const main = doc.getElementById('main');
  assert.equal(main.tagName, 'MAIN');
  assert.equal(main.getAttribute('tabindex'), '-1', 'the skip link can move focus to it');
  assert.equal(el.querySelectorAll('nav').length, 1, 'one navigation landmark for sidebar and tab bar');
  assert.equal(el.querySelector('nav').getAttribute('aria-label'), 'Main');
  const links = [...el.querySelectorAll('nav a')];
  assert.equal(links[0].getAttribute('aria-current'), 'page');
  assert.equal(links[1].hasAttribute('aria-current'), false);
  assert.equal(links[0].querySelector('.gf-shell__icon').getAttribute('aria-hidden'), 'true');
});

test('AppShell renders navigation links through a client router when given one', () => {
  const el = render(shell({ mainId: 'content', navLabel: 'Primary', renderLink: (p) => h('a', { ...p, 'data-router': 'yes' }) }));
  assert.equal(el.querySelector('.gf-skip').getAttribute('href'), '#content');
  assert.equal(el.querySelector('main').id, 'content');
  assert.equal(el.querySelector('nav').getAttribute('aria-label'), 'Primary');
  assert.equal(el.querySelectorAll('nav a[data-router="yes"].gf-nav-link').length, 3);
});

test('breakpoints and widths come from tokens', () => {
  const bpMd = tokens.scales?.bp?.md ?? tokens.bp?.md ?? '900px';
  assert.equal(bpMd, '900px');
  const widths = [...layoutCss.matchAll(/@media \((min|max)-width: (\d+)px\)/g)].map((m) => [m[1], Number(m[2])]);
  assert.ok(widths.length >= 4);
  const md = parseInt(bpMd, 10);
  const sm = parseInt(tokens.scales?.bp?.sm ?? '600px', 10);
  for (const [kind, px] of widths) assert.ok((kind === 'min' && px === md) || (kind === 'max' && px === sm - 1), `${kind}-width ${px}px is a token breakpoint`);
  for (const name of ['layout-side', 'layout-measure', 'layout-narrow']) assert.match(layoutCss, new RegExp(`var\\(--${name}\\)`), `uses --${name}`);
  const code = layoutCss.replace(/\/\*[\s\S]*?\*\//g, '');
  // 481 is the minimum window height for panes that scroll (#289), a media query and not spacing.
  const raw = [...code.matchAll(/(?<![\w-])(\d+)px/g)].map((m) => Number(m[1])).filter((n) => ![1, 2, 4, 20, 481, 599, 900].includes(n));
  assert.deepEqual(raw, [], 'spacing uses --space-*, not raw pixels');
});

test('main and the navigation scroll instead of the page, except in the large size (#289)', () => {
  const block = layoutCss.slice(layoutCss.indexOf('@media (min-width: 900px) and (min-height: 481px)'));
  assert.match(block, /html:not\(\[data-size='large'\]\) \.gf-shell \{[^}]*height: 100dvh;/);
  assert.match(block, /html:not\(\[data-size='large'\]\) \.gf-shell \.gf-shell__main \{[^}]*overflow-y: auto;/);
  // No other rule gives the shell a fixed height, so phones and the large size scroll the page.
  assert.equal(layoutCss.replace(block, '').match(/^\s*height: 100dvh;/m), null);
});

test('ListDetailLayout: both panes on wide screens, one at a time on a phone', () => {
  const list = render(h(ListDetailLayout, { title: 'Entries', list: h('ul'), detail: h('p', null, 'Entry'), listLabel: 'All entries', detailLabel: 'Entry' }));
  assert.equal(list.querySelector('h1').textContent, 'Entries');
  const panes = list.querySelector('.gf-list-detail');
  assert.equal(panes.dataset.view, 'list');
  assert.deepEqual([...panes.children].map((s) => [s.tagName, s.getAttribute('aria-label')]), [['SECTION', 'All entries'], ['SECTION', 'Entry']]);
  const detail = render(h(ListDetailLayout, { list: 'l', detail: 'd', showDetail: true, back: h('a', { href: '#list' }, 'Back to entries') }));
  assert.equal(detail.querySelector('.gf-list-detail').dataset.view, 'detail');
  assert.equal(detail.querySelector('.gf-list-detail__back a').textContent, 'Back to entries');
  assert.equal(detail.querySelector('h1'), null, 'no title, no heading: the app supplies it');
});

test('DashboardLayout and SettingsLayout give the page its h1 and a named section navigation', () => {
  const dash = render(h(DashboardLayout, { title: 'Overview', metrics: h('div', { className: 'gf-card' }, '12') }, h('section', { className: 'gf-card' }, 'Panel')));
  assert.equal(dash.querySelectorAll('h1').length, 1);
  assert.equal(dash.querySelectorAll('.gf-grid').length, 2, 'metrics row, then panels');
  const settings = render(h(SettingsLayout, { title: 'Settings', sections: [{ href: '#profile', label: 'Profile', current: true }, { href: '#security', label: 'Security' }] }, 'Form'));
  assert.equal(settings.querySelector('h1').textContent, 'Settings');
  assert.equal(settings.querySelector('nav').getAttribute('aria-label'), 'Settings sections');
  assert.equal(settings.querySelector('[aria-current="page"]').textContent, 'Profile');
});

test('SettingsLayout does what its contract says (GemsForge/ui#186)', () => {
  const { contract } = contracts.get('SettingsLayout');
  const props = Object.fromEntries(contract.props.map((p) => [p.name, p]));
  assert.deepEqual(Object.keys(props), ['title', 'sections', 'sectionsLabel', 'children']);
  assert.deepEqual(Object.values(props).filter((p) => p.required).map((p) => p.name), ['title', 'sections', 'children']);
  const sections = [{ href: '#profile', label: 'Profile' }, { href: '#security', label: 'Security', current: true }];
  const el = render(h(SettingsLayout, { title: 'Settings', sections }, h('button', { type: 'button' }, 'Save')));
  assert.equal(el.tagName.toLowerCase(), contract.element.default);
  assert.equal(el.querySelectorAll('nav').length, 1);
  assert.equal(el.querySelector('nav').getAttribute('aria-label'), props.sectionsLabel.default, 'the default name in the contract');
  assert.deepEqual([...el.querySelectorAll('nav a')].map((a) => a.getAttribute('aria-current')), [null, 'page']);
  assert.deepEqual([...el.querySelectorAll(FOCUSABLE)].map((f) => f.textContent), ['Profile', 'Security', 'Save'], 'section links, then the content');
  const named = render(h(SettingsLayout, { title: 'Réglages', sections, sectionsLabel: 'Sections des réglages' }, 'c'));
  assert.equal(named.querySelector('nav').getAttribute('aria-label'), 'Sections des réglages');
});

test('AuthLayout and FirstRunLayout are whole pages with a skip link and landmarks', () => {
  for (const el of [
    render(h(AuthLayout, { brand: 'Logbook', title: 'Sign in', footer: h('a', { href: '/signup' }, 'Create an account') }, h('form'))),
    render(h(FirstRunLayout, { brand: 'Logbook', title: 'Your workspace', steps: ['Account', 'Workspace', 'Invite', 'Done'], current: 1, actions: h('button', null, 'Continue') }, h('form'))),
  ]) {
    const first = el.querySelector(FOCUSABLE);
    assert.equal(first.className, 'gf-skip');
    assert.equal(first.getAttribute('href'), '#main');
    assert.ok(el.querySelector('header'));
    assert.equal(el.querySelector('main').id, 'main');
    assert.equal(el.querySelectorAll('h1').length, 1);
  }
  const auth = render(h(AuthLayout, { brand: 'b', title: 't', footer: 'Legal' }, 'c'));
  assert.equal(auth.querySelector('footer').textContent, 'Legal');
  const run = render(h(FirstRunLayout, { brand: 'b', title: 't', steps: ['Account', 'Workspace', 'Invite', 'Done'], current: 1 }, 'c'));
  assert.equal(run.querySelector('.gf-kicker').textContent, 'Step 2 of 4');
  const group = run.querySelector('[role="group"]');
  assert.equal(group.getAttribute('aria-labelledby'), run.querySelector('.gf-kicker').id);
  const items = [...run.querySelectorAll('.gf-steps__item')];
  assert.deepEqual(items.map((li) => li.getAttribute('aria-current')), [null, 'step', null, null]);
  assert.deepEqual(items.map((li) => li.hasAttribute('data-done')), [true, false, false, false]);
  assert.equal(render(h(FirstRunLayout, { brand: 'b', title: 't', steps: ['a', 'b'], current: 9 }, 'c')).querySelector('.gf-kicker').textContent, 'Step 2 of 2', 'clamped');
});

test('FocusLayout: the h1, then the one main object, then the rail as a named aside (GemsForge/ui#17)', async () => {
  const { FocusLayout } = await import('@gemsforge/ui');
  const page = render(h(FocusLayout, { title: 'Routing', lead: 'Send each URL to the right code.', rail: h('p', null, 'Terms in this deck'), railLabel: 'Deck' }, h('p', null, 'The card')));
  assert.equal(page.querySelector('h1').textContent, 'Routing');
  const main = page.querySelector('.gf-focus__main');
  const rail = page.querySelector('aside.gf-focus__rail');
  assert.equal(rail.getAttribute('aria-label'), 'Deck');
  assert.ok(main.compareDocumentPosition(rail) & 4, 'the rail follows the main object, so it reads second and sits below on a phone');
  assert.equal(render(h(FocusLayout, { title: 'Map' }, h('p', null, 'x'))).querySelector('aside'), null, 'no rail, no empty landmark');
  const block = css.slice(css.indexOf('.gf-focus {'));
  assert.match(block, /@media \(min-width: 900px\)[\s\S]*?\.gf-focus \{[\s\S]*?minmax\(0, 2fr\) minmax\(var\(--layout-side\), 1fr\)/);
});

// #66: the banner slot holds the forest band at the top of main, edge to edge beside the navigation.
test('AppShell banner: the band comes first in main, inside the slot, and nothing renders without it', () => {
  const el = render(h(AppShell, { brand: h('a', { href: '/' }, 'Logbook'), nav, banner: h(BannerHeader, { variant: 'featured', title: 'This week', titleLevel: 1 }) }, h('p', null, 'Content')));
  const main = el.querySelector('main');
  const slot = main.firstElementChild;
  assert.equal(slot.className, 'gf-shell__banner');
  assert.match(slot.firstElementChild.className, /gf-banner--band/);
  assert.equal(main.querySelectorAll('h1').length, 1, 'the band holds the page h1');
  assert.equal(render(shell()).querySelector('.gf-shell__banner'), null);
  // The slot cancels main's padding (space-5, then space-6 from 900px) and lines the band up with the page.
  const mainPad = [...css.matchAll(/\.gf-shell__main \{[^}]*padding: var\(--space-(\d)\) var\(--space-(\d)\)/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(mainPad, [['5', '5'], ['5', '6']], 'main padding the slot cancels');
  assert.match(css, /\.gf-shell__banner \{\s*margin: calc\(-1 \* var\(--space-5\)\) calc\(-1 \* var\(--space-5\)\) var\(--space-6\);/);
  assert.match(css, /\.gf-shell__banner \{\s*margin-inline: calc\(-1 \* var\(--space-6\)\);/);
  const registry = JSON.parse(readFileSync(new URL('../screens/templates.json', import.meta.url), 'utf8'));
  assert.ok(registry.templates.find((t) => t.name === 'AppShell').regions.some((r) => r.name === 'banner' && !r.required));
});

// #159: banner and actions render only for real content, so a numeric 0 leaves no stray text node.
test('AppShell renders no banner or actions slot, and no "0", for falsy values', () => {
  const zero = render(h(AppShell, { brand: h('a', { href: '/' }, 'Logbook'), nav, banner: 0, actions: 0 }, h('p', null, 'Content')));
  assert.equal(zero.querySelector('.gf-shell__banner'), null);
  assert.equal(zero.querySelector('.gf-shell__actions'), null);
  assert.doesNotMatch(zero.querySelector('main').textContent, /^0/, 'no stray 0 at the top of main');
  assert.doesNotMatch(zero.querySelector('header').textContent, /0/, 'no stray 0 in the header');
  const real = render(h(AppShell, { brand: 'b', nav, banner: h(BannerHeader, { variant: 'featured', title: 'x' }), actions: 'Account' }, 'c'));
  assert.ok(real.querySelector('.gf-shell__banner') && real.querySelector('.gf-shell__actions'));
});
