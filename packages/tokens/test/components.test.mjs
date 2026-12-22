import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const css = read('components/components.css');
const contract = JSON.parse(read('tokens/contract.json'));
const tokensCss = read('dist/tokens.css');

test('components use tokens, not raw colours', () => {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.deepEqual(code.match(/#[0-9a-f]{3,8}\b/gi) ?? [], []);
  assert.deepEqual(code.match(/\b(rgb|rgba|hsl|hsla)\(/gi) ?? [], []);
});

test('components only reference tokens that exist', () => {
  const defined = new Set([...tokensCss.matchAll(/--([a-z0-9-]+):/g)].map((m) => m[1]));
  // --font-heading is optional: only a theme that overrides its heading font sets it, so it is used with a fallback.
  const optional = new Set(['font-heading']);
  // Component-local properties start with --gf- and must be set in this file (the dashboard status trio, #98).
  const local = new Set([...css.matchAll(/(?<![\w-])--(gf-[a-z0-9-]+):/g)].map((m) => m[1]));
  const used = new Set([...css.matchAll(/var\(--([a-z0-9-]+)/g)].map((m) => m[1]));
  const missing = [...used].filter((n) => !defined.has(n) && !optional.has(n) && !local.has(n));
  for (const n of optional) assert.match(css, new RegExp(`var\\(--${n}, `), `--${n} must always have a fallback`);
  assert.deepEqual(missing, []);
});

test('!important appears only in the reduced-motion block', () => {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const start = code.indexOf('@media (prefers-reduced-motion: reduce)');
  const before = code.slice(0, start);
  const after = code.slice(code.indexOf('}\n  }', start));
  assert.ok(start > 0);
  assert.equal((before + after).includes('!important'), false);
});

test('every component is in a cascade layer', () => {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let depth = 0;
  for (const block of code.split(/(?=[{}])/)) {
    if (block.startsWith('{')) depth++;
    if (block.startsWith('}')) depth--;
    if (depth === 0 && block.trim().startsWith('}')) {
      const rest = block.slice(1).trim();
      if (rest && !rest.startsWith('@layer')) assert.fail(`Rule outside a layer: ${rest.slice(0, 60)}`);
    }
  }
});

test('controls meet the 44px target and have a focus ring', () => {
  for (const sel of ['.gf-btn {', '.gf-input {', '.gf-check {', '.gf-nav-link {']) {
    const block = css.slice(css.indexOf(sel), css.indexOf('}', css.indexOf(sel)));
    assert.match(block, /min-height: var\(--target-min\)/, sel);
  }
  // A removable tag is a small control: its own box meets WCAG 2.5.8 (24px), its ::after the 44px target.
  const tag = css.slice(css.indexOf('.gf-tag--removable {'), css.indexOf('.gf-tag--removable:hover'));
  assert.match(tag, /\.gf-tag--removable \{[^}]*min-height: 24px/);
  assert.match(tag, /::after \{[^}]*min-height: var\(--target-min\)/);
  assert.match(css, /:focus-visible \{\n\s+outline: var\(--focus-width\) solid var\(--focus\);/);
  assert.match(css, /outline-color: var\(--focus-on-dark\)/);
  // Legends and labels on a dark surface switch to the on-dark colour, like headings (GemsForge/ui#17).
  assert.match(css, /\.gf-card--featured :is\(\.gf-legend, \.gf-label\) \{\n\s+color: var\(--on-dark\);/);
});

test('the top edge on dark surfaces belongs to GemsForge dark mode only (GemsForge/ui#64)', () => {
  // The selectors that turn the edge on are the ones tokens.css uses for GemsForge dark mode, so they can't drift apart.
  const on = [...css.matchAll(/([^{}]*)\{\s*--gf-dark-edge: inset 0 4px 0 var\(--accent\);/g)].flatMap((m) => m[1].replace(/\/\*[\s\S]*?\*\//g, '').split(',').map((s) => s.trim().replace(/'/g, '"')));
  const dark = [...tokensCss.matchAll(/([^{}]*)\{\s*color-scheme: dark;/g)].flatMap((m) => m[1].replace(/\/\*[\s\S]*?\*\//g, '').split(',').map((s) => s.trim())).filter((s) => s.includes('gemsforge') || s.startsWith(':root'));
  assert.equal(on.length, 4);
  assert.deepEqual(on.sort(), dark.sort());
  // A theme nested in a GemsForge dark page clears the inherited edge.
  assert.match(css, /\[data-theme\] \{\n\s+--gf-dark-edge: 0 0 transparent;/);
  for (const sel of ['.gf-inverse,\n  .gf-card--featured {', '.gf-card.gf-inverse,\n  .gf-card--featured {', '\n  .gf-banner--band {']) {
    const at = css.indexOf(sel);
    assert.ok(at > 0, sel);
    assert.match(css.slice(at, css.indexOf('}', at)), /box-shadow: var\(--gf-dark-edge/, sel);
  }
});

test('the catalog shows every contract colour', () => {
  const html = read('catalog/index.html');
  const list = JSON.parse(html.match(/var COLORS = (\[[^\]]+\])/)[1].replace(/'/g, '"'));
  assert.deepEqual(list, Object.keys(contract.color));
});

test('removable tag hit areas are 44px each way and do not overlap inside .gf-tag-list', () => {
  const px = (name) => Number(css.match(new RegExp(`--${name}: (\\d+)px`))?.[1] ?? tokensCss.match(new RegExp(`--${name}: (\\d+)px`))[1]);
  const block = (sel) => css.slice(css.indexOf(sel), css.indexOf('}', css.indexOf(sel)));
  const after = block('.gf-tag--removable::after {');
  assert.match(after, /width: max\(100%, var\(--target-min\)\)/);
  assert.match(after, /min-height: var\(--target-min\)/);
  assert.match(after, /translate\(-50%, -50%\)/, 'the hit area is centred on the tag');
  const tag = block('.gf-tag--removable {');
  const minBox = Number(tag.match(/min-height: (\d+)px/)[1]);
  assert.equal(Number(tag.match(/min-width: (\d+)px/)[1]), minBox);
  // The hit area reaches (target - box) / 2 past each edge, so neighbours need a gap of target - box.
  const list = block('.gf-tag-list {');
  assert.match(list, /flex-wrap: wrap/);
  const gap = list.match(/gap: var\(--([a-z0-9-]+)\)/)[1];
  assert.ok(px(gap) >= px('target-min') - minBox, `.gf-tag-list gap ${px(gap)}px must be at least ${px('target-min') - minBox}px`);
  const disabled = block('.gf-tag--removable:disabled {');
  assert.match(disabled, /cursor: not-allowed/);
  assert.match(css, /\.gf-tag--removable:hover:not\(:disabled\)/);
});

test('a TagGroup tag gives its remove button (or the tag, when selectable) the same 44px hit area', () => {
  const block = (sel) => css.slice(css.indexOf(sel), css.indexOf('}', css.indexOf(sel)));
  const tag = block('.gf-tag-group .gf-tag {');
  assert.match(tag, /min-width: 24px/);
  assert.match(tag, /min-height: 24px/);
  assert.match(block('.gf-tag {'), /position: relative/, 'the hit area is placed on the tag');
  for (const sel of ['.gf-tag__remove::after {', '.gf-tag--selectable::before {']) {
    const area = block(sel);
    assert.match(area, /position: absolute/, sel);
    assert.match(area, /width: max\(100%, var\(--target-min\)\)/, sel);
    assert.match(area, /min-height: var\(--target-min\)/, sel);
    assert.match(area, /translate\(-50%, -50%\)/, sel);
  }
  // In a selectable tag the remove area is centred on the × button itself, 44px each way.
  assert.match(block('.gf-tag--selectable .gf-tag__remove {'), /position: relative/);
  assert.match(block('.gf-tag--selectable .gf-tag__remove::after {'), /width: var\(--target-min\)/);
});

test('the danger dialog cap stays inside the rounded corners, and dark modes get a heavier scrim', () => {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const danger = code.match(/\.gf-dialog--danger\s*\{([^}]*)\}/)[1];
  assert.doesNotMatch(danger, /border/, 'a thicker top border bulges at the rounded corners');
  assert.match(danger, /box-shadow:\s*inset 0 4px 0 var\(--danger\), var\(--sh-3\)/);
  const scrim = code.match(/\.gf-dialog::backdrop,\s*\.gf-dialog-overlay\s*\{([^}]*)\}/)[1];
  assert.match(scrim, /background: color-mix\(in srgb, var\(--dark\) 55%, transparent\);/, 'fallback for browsers without light-dark()');
  assert.match(scrim, /light-dark\(color-mix\(in srgb, var\(--dark\) 55%, transparent\), color-mix\(in srgb, var\(--dark\) 80%, transparent\)\)/);
});
