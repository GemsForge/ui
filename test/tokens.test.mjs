import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { contrast } from '../scripts/color.mjs';
import { loadTokens, validate, outputs } from '../scripts/build.mjs';

const root = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

test('contrast matches the WCAG formula', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
  assert.equal(contrast('#fff', '#fff'), 1);
  assert.equal(contrast('#767676', '#ffffff').toFixed(2), '4.54');
});

test('every theme defines the contract and passes AA contrast', () => {
  assert.deepEqual(validate(loadTokens()), []);
});

test('the validator catches a missing token and a failing pair', () => {
  const tokens = loadTokens();
  const broken = structuredClone(tokens);
  const light = broken.themes.find((t) => t.name === 'gemsforge').modes.light;
  delete light.ink;
  assert.ok(validate(broken).some((p) => p.includes('missing --ink')));
  const lowContrast = structuredClone(tokens);
  lowContrast.themes.find((t) => t.name === 'gemsforge').modes.light.muted = '#b0b0b0';
  assert.ok(validate(lowContrast).some((p) => p.includes('--muted on --bg')));
  const unknown = structuredClone(tokens);
  unknown.themes[0].modes.light.sparkle = '#ffffff';
  assert.ok(validate(unknown).some((p) => p.includes('--sparkle is not in tokens/contract.json')));
});

test('dist/ and docs/contrast.md are up to date', () => {
  execFileSync(process.execPath, [new URL('../scripts/build.mjs', import.meta.url).pathname, '--check'], { stdio: 'pipe' });
});

test('the brand is the default and has a dark mode', () => {
  const css = read('dist/tokens.css');
  assert.match(css, /:root,\n\[data-theme="gemsforge"\] \{\n  color-scheme: light;/);
  assert.match(css, /@media \(prefers-color-scheme: dark\)/);
  assert.match(css, /\[data-theme="gemsforge"\]\[data-mode="dark"\]/);
});

test('a client theme file carries no GemsForge brand values', () => {
  const tokens = loadTokens();
  const files = outputs(tokens);
  const brand = tokens.themes.find((t) => t.name === 'gemsforge').modes.light;
  for (const t of tokens.themes.filter((t) => t.kind === 'client')) {
    const css = files[`dist/themes/${t.name}.css`];
    assert.ok(!css.includes('gemsforge"'), `${t.name}.css names the brand theme`);
    for (const key of ['accent', 'ink', 'bg']) assert.ok(!css.includes(brand[key]), `${t.name}.css contains brand --${key}`);
    assert.match(css, new RegExp(`:root,\\n\\[data-theme="${t.name}"\\]`));
  }
});
