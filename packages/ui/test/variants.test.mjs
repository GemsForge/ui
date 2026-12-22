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
  assert.equal(mark.className, 'gf-icon gf-prism-mark', 'no unstyled facet modifier class');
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
  assert.equal(render(h(BannerHeader, { title: 'x', as: 'div' })).hasAttribute('aria-labelledby'), false, 'only a landmark is labelled');
});

test('BannerHeader without a title is a plain div with no empty heading', () => {
  const banner = render(h(BannerHeader, { lead: 'Your entries this week.' }));
  assert.equal(banner.tagName, 'DIV');
  assert.equal(banner.hasAttribute('aria-labelledby'), false);
  assert.equal(banner.querySelector('h1, h2, h3, h4'), null);
  assert.equal(banner.querySelector('.gf-prism-mark').getAttribute('aria-hidden'), 'true', 'the mark stays');
  const bare = render(h(BannerHeader, { mark: false, lead: 'x' }));
  assert.equal(bare.querySelector('.gf-banner__titlebar'), null, 'no empty title bar');
  assert.equal(render(h(BannerHeader, { as: 'section', lead: 'x' })).hasAttribute('aria-labelledby'), false);
});

test('G1: prism hues appear only in the mark and thin accents, with no animation', () => {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({ sel: sel.trim(), body }));
  const users = rules.filter((r) => r.body.includes('var(--prism-')).map((r) => r.sel);
  assert.deepEqual(users.sort(), ['.gf-accent-rule', '.gf-card--accent::before', '.gf-prism-mark'].sort());
  const signature = rules.filter((r) => /gf-(prism-mark|accent-rule|card--glow|card--accent|banner)/.test(r.sel));
  for (const r of signature) assert.doesNotMatch(r.body, /animation|transition/, `${r.sel} is static`);
  // No gem panels: only the small mark is cut like a gem; glow cards and banners stay rectangles.
  const panels = rules.filter((r) => /gf-(card--glow|card--accent|banner)/.test(r.sel));
  assert.ok(panels.some((r) => r.sel.startsWith('.gf-banner')), 'banner rules are checked');
  for (const r of panels) assert.doesNotMatch(r.body, /clip-path|mask/, `${r.sel}: no gem-shaped panels`);
  assert.match(css, /\[data-theme='wireframe'\][^{]*gf-prism-mark[^{]*\{\s*filter: grayscale\(1\)/, 'Wireframe shows the signature in grey');
});

// #66: variant featured is the forest band (signature S3): full width, square, on --dark, no glow.
test('BannerHeader featured is the forest band; other variants fall back to the raised panel', () => {
  const band = render(h(BannerHeader, { variant: 'featured', title: 'This week', titleLevel: 1, lead: 'x' }));
  assert.match(band.className, /\bgf-card--featured\b/);
  assert.match(band.className, /\bgf-banner--band\b/);
  assert.doesNotMatch(band.className, /gf-card--glow/, 'the band has no glow');
  assert.ok(band.querySelector('h1.gf-banner__title'));
  // B4 (owner pick): the gem moves to the kicker, the title has no gem beside it, and there is no prism rule.
  const withKicker = render(h(BannerHeader, { variant: 'featured', kicker: 'Workspace', title: 'Items' }));
  assert.equal(withKicker.querySelector('.gf-banner__kicker').textContent, 'Workspace');
  assert.ok(withKicker.querySelector('.gf-banner__kicker .gf-prism-mark'), 'the gem sits in the kicker');
  assert.equal(withKicker.querySelector('.gf-banner__titlebar .gf-prism-mark'), null);
  assert.equal(withKicker.querySelector('.gf-accent-rule'), null, 'no rainbow rule in the band');
  assert.equal(render(h(BannerHeader, { variant: 'featured', title: 'x', mark: false })).querySelector('.gf-banner__kicker'), null, 'no empty kicker');
  assert.equal(withKicker.querySelector('.gf-banner__kicker').hasAttribute('aria-hidden'), false, 'a kicker with text is read');
  assert.equal(render(h(BannerHeader, { variant: 'featured', title: 'x' })).querySelector('.gf-banner__kicker').getAttribute('aria-hidden'), 'true', 'a gem-only kicker is not read as a blank paragraph');
  assert.match(css, /\.gf-banner--band \.gf-banner__title \{[^}]*font-family: var\(--font-serif\);[^}]*font-size: var\(--fs-h2\);/, 'Georgia display title');
  // Solid and outlined primary and neutral buttons all show as the light button in the band (review of #67).
  const light = css.match(/\.gf-banner--band \.gf-btn:not\(([^)]*)\) \{([^}]*)\}/);
  assert.ok(light, 'band button rule');
  assert.deepEqual(light[1].split(',').map((s) => s.trim()).sort(), ['.gf-btn--danger', '.gf-btn--ghost', '.gf-btn--outline-danger', '.gf-btn--secondary']);
  assert.match(light[2], /background: var\(--on-dark\);[^]*color: var\(--dark\);/);
  const raised = render(h(BannerHeader, { title: 'x' }));
  assert.match(raised.className, /gf-card--glow/);
  assert.ok(raised.querySelector('.gf-banner__titlebar .gf-prism-mark') && raised.querySelector('.gf-accent-rule'), 'the panel keeps the gem by the title and the rule');
  assert.doesNotMatch(raised.className, /featured|--band/);
  assert.doesNotMatch(render(h(BannerHeader, { title: 'x', variant: 'quiet' })).className, /featured|--band|quiet/, 'outside the contract: raised');
  const rule = css.match(/^\s*\.gf-banner--band \{([^}]*)\}/m)?.[1] ?? '';
  assert.match(rule, /border-radius: 0;/, 'square: it runs edge to edge');
  assert.match(rule, /box-shadow: var\(--gf-dark-edge, 0 0 transparent\);/, 'no card shadow, only the GemsForge dark-mode top edge (#64)');
  assert.match(rule, /border-color: var\(--line-strong\);/, 'a bottom edge keeps it visible on a dark page');
  assert.match(rule, /padding-inline: max\(var\(--space-5\), calc\(\(100% - var\(--layout-wrap\)\) \/ 2\)\);/, 'content keeps the page width');
  const contract = contracts.get('BannerHeader').contract;
  assert.deepEqual(contract.narrow.variants, ['raised', 'featured']);
});
