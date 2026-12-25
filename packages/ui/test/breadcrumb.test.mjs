// Breadcrumb (GemsForge/ui#189): markup, names and the current page from the contract, on the built package.
// Targets, wrapping, contrast and the focus ring are checked in a browser (Storybook smoke and the PR).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Breadcrumb } from '@gemsforge/ui';
import { loadContracts } from '@gemsforge/ui/contracts';

const css = readFileSync(createRequire(import.meta.url).resolve('@gemsforge/tokens/components.css'), 'utf8');
const { contract } = loadContracts(new URL('../contracts/', import.meta.url).pathname).get('Breadcrumb');
const items = [{ href: '/studio', label: 'Studio' }, { href: '/studio/content', label: 'Content' }, { href: '/studio/content/pages', label: 'Pages' }];
const html = (props) => renderToStaticMarkup(h(Breadcrumb, { items, ...props }));
const render = (props) => new JSDOM(html(props)).window.document.body.firstElementChild;

test('a named navigation with an ordered list, top level first', () => {
  const nav = render();
  assert.equal(nav.tagName.toLowerCase(), contract.element.default);
  assert.equal(nav.getAttribute('aria-label'), contract.props.find((p) => p.name === 'label').default);
  assert.equal(render({ label: "Fil d'Ariane" }).getAttribute('aria-label'), "Fil d'Ariane");
  assert.deepEqual([...nav.querySelectorAll('ol > li')].map((li) => li.textContent), ['Studio', 'Content', 'Pages'], 'no separator text in the markup');
});

test('the last item is the current page and never a link, even with an href', () => {
  const nav = render();
  assert.deepEqual([...nav.querySelectorAll('a')].map((a) => a.getAttribute('href')), ['/studio', '/studio/content']);
  const current = nav.querySelectorAll('[aria-current]');
  assert.equal(current.length, 1);
  assert.equal(current[0].textContent, 'Pages');
  assert.equal(current[0].getAttribute('aria-current'), 'page');
  assert.equal(render({ items: [{ label: 'Home', href: '/' }] }).querySelector('a'), null, 'one item is just the current page');
});

test('a level without an href is plain text, and an empty trail renders nothing', () => {
  const nav = render({ items: [{ href: '/', label: 'Studio' }, { label: 'Archive' }, { label: 'Notes' }] });
  assert.deepEqual([...nav.querySelectorAll('a')].map((a) => a.textContent), ['Studio']);
  assert.equal(nav.querySelectorAll('[aria-current]').length, 1, 'the plain level is not marked as current');
  assert.equal(html({ items: [] }), '');
});

test('renderLink draws every link with a client router; other attributes reach the nav', () => {
  const nav = render({ renderLink: (p) => h('a', { ...p, 'data-router': 'yes' }), id: 'trail', className: 'mine' });
  assert.equal(nav.querySelectorAll('a[data-router="yes"].gf-breadcrumb__link').length, 2);
  assert.equal(nav.id, 'trail');
  assert.equal(nav.className, 'gf-breadcrumb mine');
});

test('every class exists in components.css; links are 44px and separators have empty alternative text', () => {
  for (const c of new Set([...html().matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(' ')))) assert.ok(css.includes(`.${c}`), c);
  assert.match(css, /\.gf-breadcrumb__link,\s*\.gf-breadcrumb__text \{[^}]*min-height: var\(--target-min\)/);
  assert.match(css, /\.gf-breadcrumb__item \+ \.gf-breadcrumb__item::before \{[^}]*content: '\/' \/ '';/);
  assert.match(css, /\.gf-breadcrumb__list \{[^}]*flex-wrap: wrap/);
});
