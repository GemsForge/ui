// GemsForge variants (GemsForge/ui#8): they extend base contracts, keep base accessibility, use the prism
// hues only in the mark and thin accents (G1), and have no motion to fall back from.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { BannerHeader, Button, GlowCard, Icon, PrismMark } from '@gemsforge/ui';
import { loadContracts, resolveContract } from '@gemsforge/ui/contracts';

const require = createRequire(import.meta.url);
const css = readFileSync(require.resolve('@gemsforge/tokens/components.css'), 'utf8');
const contracts = loadContracts(new URL('../contracts/', import.meta.url).pathname);
const bases = new Map([...contracts].filter(([, v]) => v.contract.layer === 'base').map(([k, v]) => [k, v.contract]));
const render = (el) => new JSDOM(renderToString(el)).window.document.body.firstElementChild;

test('each variant extends a base contract and resolves to it', () => {
  for (const [name, base] of [['PrismMark', 'Icon'], ['GlowCard', 'Card'], ['BannerHeader', 'Card']]) {
    const { contract } = contracts.get(name);
    assert.equal(contract.layer, 'gemsforge');
    assert.equal(contract.extends, base);
    const full = resolveContract(contract, bases);
    assert.deepEqual(full.accessibility, bases.get(base).accessibility, `${name} keeps ${base}'s accessibility`);
    assert.ok(full.motion.reducedMotion, `${name} states its reduced-motion fallback`);
  }
});

test('PrismMark and Icon are decorative unless labelled', () => {
  const mark = render(h(PrismMark, { size: 25 }));
  assert.equal(mark.getAttribute('aria-hidden'), 'true');
  assert.match(mark.className, /gf-icon gf-prism-mark/);
  assert.match(mark.getAttribute('style'), /width:25px;height:32px/, 'fixed 1.28 facet ratio');
  const named = render(h(PrismMark, { label: 'GemsForge' }));
  assert.equal(named.getAttribute('role'), 'img');
  assert.equal(named.getAttribute('aria-label'), 'GemsForge');
  assert.equal(named.hasAttribute('aria-hidden'), false);
  assert.equal(render(h(Icon, null, h('svg'))).getAttribute('aria-hidden'), 'true');
});

test('GlowCard is a Card with the glow, and the accent rule only on request', () => {
  const card = render(h(GlowCard, { title: 'This month', variant: 'featured' }, '12 entries'));
  assert.equal(card.tagName, 'SECTION');
  assert.equal(card.getAttribute('aria-labelledby'), card.querySelector('h2').id);
  assert.match(card.className, /gf-card--glow/);
  assert.doesNotMatch(card.className, /gf-card--featured/, 'narrowed to raised');
  assert.doesNotMatch(card.className, /gf-card--accent/);
  assert.match(render(h(GlowCard, { accent: true }, 'x')).className, /gf-card--accent/);
});

test('BannerHeader: a named region with a decorative mark, rule and art', () => {
  const banner = render(h(BannerHeader, {
    title: 'Journal', titleLevel: 1, lead: 'Your entries this week.',
    actions: h(Button, null, 'New entry'), art: h('img', { src: 'a.svg', alt: '' }),
  }));
  const title = banner.querySelector('h1.gf-banner__title');
  assert.equal(banner.getAttribute('aria-labelledby'), title.id);
  assert.equal(banner.querySelector('.gf-prism-mark').getAttribute('aria-hidden'), 'true');
  assert.equal(banner.querySelector('.gf-accent-rule').getAttribute('aria-hidden'), 'true');
  assert.equal(banner.querySelector('.gf-banner__art').getAttribute('aria-hidden'), 'true');
  assert.equal(banner.querySelector('.gf-banner__actions button').textContent, 'New entry');
  assert.equal(render(h(BannerHeader, { title: 'x', mark: false })).querySelector('.gf-prism-mark'), null);
});

test('G1: prism hues appear only in the mark and thin accents, with no animation', () => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({ sel: sel.trim(), body }));
  const users = rules.filter((r) => r.body.includes('var(--prism-')).map((r) => r.sel);
  assert.deepEqual(users.sort(), ['.gf-accent-rule', '.gf-card--accent::before', '.gf-prism-mark'].sort());
  const signature = rules.filter((r) => /gf-(prism-mark|accent-rule|card--glow|card--accent|banner)/.test(r.sel));
  for (const r of signature) assert.doesNotMatch(r.body, /animation|transition/, `${r.sel} is static`);
  assert.doesNotMatch(css, /gf-card--glow[^{]*\{[^}]*clip-path/, 'no gem-shaped panels');
  assert.match(css, /\[data-theme='wireframe'\][^{]*gf-prism-mark[^{]*\{\s*filter: grayscale\(1\)/, 'Wireframe shows the signature in grey');
});
