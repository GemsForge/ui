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

test('the default fits an app screen, with touch-sized controls on touch and phones; large is opt-in (#289)', () => {
  const { sizes, themes } = loadTokens();
  for (const file of ['dist/tokens.css', ...themes.map((t) => `dist/themes/${t.name}.css`)]) {
    const css = read(file);
    const root = /:root \{([^}]*)\}/.exec(css)[1];
    assert.match(root, /--fs-body: 14px;/, file);
    assert.match(root, /--fs-h1: clamp\(24px, 2\.4vw, 30px\);/, file);
    assert.match(root, /--target-min: 36px;/, file);
    assert.match(css, /@media \(pointer: coarse\), \(max-width: 599\.98px\) \{\s*:root \{\s*--target-min: 44px;/, file);
    const large = /\[data-size="large"\] \{([^}]*)\}/.exec(css);
    assert.match(large[1], /--fs-body: 17px;/, file);
    assert.match(large[1], /--target-min: 44px;/, file);
    assert.ok(large.index > css.indexOf('(pointer: coarse)'), `${file}: the size comes after the scale it overrides`);
  }
  assert.equal(JSON.parse(read('dist/tokens.json')).sizes.large.target.min, sizes.large.target.min);
});

test('the validator catches a size that overrides nothing and a control under 24px', () => {
  const unknown = structuredClone(loadTokens());
  unknown.sizes.large.fs.huge = '90px';
  assert.ok(validate(unknown).some((p) => p.includes('large sets --fs-huge')));
  const tiny = structuredClone(loadTokens());
  tiny.sizes.large.target.min = '20px';
  assert.ok(validate(tiny).some((p) => p.includes('--target-min is 20px')));
});

test('a size with controls under the touch target gets its own touch rule', () => {
  const tokens = structuredClone(loadTokens());
  tokens.sizes.mid = { target: { min: '40px' } };
  assert.match(outputs(tokens)['dist/tokens.css'], /max-width: 599\.98px\) \{\s*\[data-size="mid"\] \{\s*--target-min: 44px;/);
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
