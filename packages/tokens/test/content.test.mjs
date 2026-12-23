// Content, highlight and code colours (GemsForge/ui#157).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTokens, validate, outputs, resolveThemes } from '../scripts/build.mjs';

const NAMES = ['mint', 'gold', 'blue', 'green', 'purple', 'orange', 'red', 'gray'];
const CODE = ['code-bg', 'code-text', 'code-comment', 'code-keyword', 'code-string', 'code-number', 'code-function', 'code-type', 'code-punctuation', 'code-added', 'code-removed'];
const SURFACES = ['bg', 'surface', 'surface-2'];
const tokens = loadTokens();
const theme = (t, name) => t.themes.find((x) => x.name === name);
const camel = (s) => s.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

test('the content names are the eight Gem Life property option colours', () => {
  assert.deepEqual(tokens.content.names, NAMES);
  const keys = Object.keys(tokens.content.color);
  for (const n of NAMES) for (const k of [`text-${n}`, `highlight-${n}`]) assert.ok(keys.includes(k), k);
  for (const k of CODE) assert.ok(keys.includes(k), k);
});

test('every name has a text and a highlight colour, for light and dark', () => {
  for (const mode of ['light', 'dark']) for (const k of Object.keys(tokens.content.color)) assert.match(tokens.content.defaults[mode][k], /^#[0-9a-f]{6}$/i, `${mode} ${k}`);
});

test('the build checks the owner\'s contrast pairs at 4.5:1 in every theme and mode', () => {
  const has = (fg, bg) => tokens.content.pairs.some((p) => p.fg === fg && p.bg.includes(bg) && p.min === 4.5);
  for (const n of NAMES) {
    for (const s of SURFACES) assert.ok(has(`text-${n}`, s), `text-${n} on ${s}`);
    assert.ok(has('ink', `highlight-${n}`), `ink on highlight-${n}`);
    assert.ok(has(`text-${n}`, `highlight-${n}`), `text-${n} on highlight-${n}`);
  }
  for (const k of CODE.slice(1)) assert.ok(has(k, 'code-bg'), `${k} on code-bg`);
  assert.deepEqual(validate(tokens), []);
});

test('a content or code value that misses 4.5:1 fails the build', () => {
  const low = structuredClone(tokens);
  low.content.defaults.light['text-gold'] = '#c9a227';
  assert.ok(validate(low).some((p) => /--text-gold on --surface is .*needs 4.5:1/.test(p)));
  const code = structuredClone(tokens);
  code.content.defaults.dark['code-comment'] = '#3a3f3c';
  assert.ok(validate(code).some((p) => /--code-comment on --code-bg is .*needs 4.5:1/.test(p)));
  const ink = structuredClone(tokens);
  ink.content.defaults.dark['highlight-blue'] = '#6f8fb8';
  assert.ok(validate(ink).some((p) => /--ink on --highlight-blue/.test(p)));
});

test('a theme overrides any content colour; one that doesn\'t gets the defaults', () => {
  const custom = structuredClone(tokens);
  theme(custom, 'ocean').modes.dark['text-mint'] = '#8fe6d0';
  theme(custom, 'ocean').modes.light['code-bg'] = '#f2f8f9';
  assert.deepEqual(validate(custom), []);
  const ocean = resolveThemes(custom).find((t) => t.name === 'ocean');
  assert.equal(ocean.modes.dark['text-mint'], '#8fe6d0');
  assert.equal(ocean.modes.light['code-bg'], '#f2f8f9');
  assert.equal(ocean.modes.dark['text-gold'], tokens.content.defaults.dark['text-gold']);
  // A light-only (client) theme gets the light defaults.
  const onyx = resolveThemes(tokens).find((t) => t.name === 'onyx');
  assert.equal(onyx.modes.light['highlight-red'], tokens.content.defaults.light['highlight-red']);
  // An override is checked too, and an unknown content key fails.
  const bad = structuredClone(tokens);
  theme(bad, 'ocean').modes.dark['text-mint'] = '#1d5d50';
  assert.ok(validate(bad).some((p) => p.startsWith('ocean/dark: --text-mint on --bg')));
  theme(bad, 'ocean').modes.dark['text-teal'] = '#8fe6d0';
  assert.ok(validate(bad).some((p) => p.includes('--text-teal is not in tokens/contract.json or tokens/content.json')));
});

test('the CSS, tokens.json, DTCG and Tamagui outputs carry every content and code colour', () => {
  const files = outputs(tokens);
  const json = JSON.parse(files['dist/tokens.json']);
  const dtcg = JSON.parse(files['dist/tokens.dtcg.json']);
  const tamagui = JSON.parse(files['dist/tamagui/tamagui.json']);
  const keys = Object.keys(tokens.content.color);
  for (const [name, t] of Object.entries(json.themes)) {
    const css = files[`dist/themes/${name}.css`];
    for (const [mode, values] of Object.entries(t.modes)) {
      for (const k of keys) {
        assert.match(values[k], /^#[0-9a-f]{6}$/i, `${name}/${mode} tokens.json ${k}`);
        assert.ok(css.includes(`--${k}: ${values[k]};`), `${name}.css --${k}`);
        assert.equal(dtcg.theme[name][mode][k].$value, values[k], `${name}/${mode} DTCG ${k}`);
        assert.equal(tamagui.themes[`${mode}_${name}`][camel(k)], values[k], `${mode}_${name} Tamagui ${camel(k)}`);
      }
    }
  }
});
