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
  const used = new Set([...css.matchAll(/var\(--([a-z0-9-]+)/g)].map((m) => m[1]));
  const missing = [...used].filter((n) => !defined.has(n) && !optional.has(n));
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
});

test('the catalog shows every contract colour', () => {
  const html = read('catalog/index.html');
  const list = JSON.parse(html.match(/var COLORS = (\[[^\]]+\])/)[1].replace(/'/g, '"'));
  assert.deepEqual(list, Object.keys(contract.color));
});
