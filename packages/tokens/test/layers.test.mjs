// Token layers and theme slots (GemsForge/ui#3): brand kit as layer 1, primitives, semantic colours,
// v0 themes, slots for product and client themes, the heading-font override, and the outputs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadTokens, validate, outputs, resolveThemes } from '../scripts/build.mjs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const problems = (change) => {
  const tokens = structuredClone(loadTokens());
  change(tokens);
  return validate(tokens).join('\n');
};
const theme = (tokens, name) => tokens.themes.find((t) => t.name === name);

test('layer 1 is the brand kit, exactly', () => {
  const { brand } = loadTokens();
  assert.equal(brand.forest, '#365e3c');
  assert.equal(brand['green-black'], '#1f2a22');
  assert.equal(brand['off-white'], '#f4f4f2');
  const css = read('dist/tokens.css');
  assert.match(css, /--brand-forest: #365e3c;\n  --brand-green-black: #1f2a22;\n  --brand-off-white: #f4f4f2;/);
});

test('the brand theme references the brand kit and resolves to it', () => {
  const tokens = loadTokens();
  const light = theme(tokens, 'gemsforge').modes.light;
  assert.equal(light.accent, '{brand.forest}');
  assert.equal(light.ink, '{brand.green-black}');
  assert.equal(light.bg, '{brand.off-white}');
  const resolved = resolveThemes(tokens).find((t) => t.name === 'gemsforge').modes.light;
  assert.deepEqual([resolved.accent, resolved.ink, resolved.bg], ['#365e3c', '#1f2a22', '#f4f4f2']);
  assert.match(problems((t) => (theme(t, 'gemsforge').modes.light.accent = '#2a4a2f')), /--accent must be \{brand.forest\}/);
});

test('no theme redefines the brand', () => {
  assert.match(problems((t) => (theme(t, 'wireframe').modes.light.accent = '#365E3C')), /repeats a brand colour/);
  assert.match(problems((t) => (theme(t, 'espresso').modes.light.accent = '{brand.forest}')), /only the GemsForge brand theme may/);
  assert.match(problems((t) => (t.brand.forest = '#00ff00') && delete t.brand['off-white']), /off-white must be an opaque hex/);
  assert.match(problems((t) => (t.brand.sage = '#5f6b66')), /"sage" is not part of the brand kit/);
  assert.match(problems((t) => (theme(t, 'wireframe').kind = 'brand')), /Only the gemsforge theme may be kind "brand"/);
});

test('primitives: palettes, type, space, radius, shadows, durations and breakpoints', () => {
  const { palettes, scales } = loadTokens();
  assert.ok(Object.keys(palettes.grey).length >= 10);
  for (const group of ['font', 'fs', 'space', 'r', 'sh', 'dur', 'bp']) assert.ok(scales[group], `scales.${group}`);
  const css = read('dist/tokens.css');
  for (const name of ['--fs-body', '--space-4', '--r-ctl', '--sh-2', '--dur-base', '--bp-md']) assert.match(css, new RegExp(`${name}: `));
  assert.match(problems((t) => (theme(t, 'wireframe').modes.light.bg = '{palette.grey.55}')), /unknown reference \{palette.grey.55\}/);
});

test('semantic colours cover surface, text, border, accent, focus and feedback', () => {
  const { contract } = loadTokens();
  for (const name of ['bg', 'surface', 'ink', 'muted', 'line', 'control-line', 'accent', 'on-accent', 'focus', 'danger', 'ok', 'warn', 'info']) {
    assert.ok(contract.color[name], `contract.json defines --${name}`);
  }
});

test('v0 themes: GemsForge and grey Wireframe, each light and dark', () => {
  const tokens = loadTokens();
  for (const name of ['gemsforge', 'wireframe']) {
    const t = theme(tokens, name);
    assert.ok(t.modes.light && t.modes.dark, `${name} has light and dark`);
  }
  assert.equal(theme(tokens, 'wireframe').kind, 'wireframe');
  const wire = resolveThemes(tokens).find((t) => t.name === 'wireframe');
  // Status colours and the content and code colours (#157) keep their hue: they carry meaning, even in a wireframe.
  const status = /^(danger|ok|warn|info)(-bg)?$/;
  const content = Object.keys(tokens.content.color);
  for (const [mode, values] of Object.entries(wire.modes)) {
    for (const [name, v] of Object.entries(values)) {
      if (!status.test(name) && !content.includes(name)) assert.match(v, /^#([0-9a-f]{2})\1\1$/i, `wireframe/${mode} --${name} is grey`);
    }
  }
});

test('product and client themes go in slots, without touching primitives or brand', () => {
  const tokens = loadTokens();
  assert.deepEqual(tokens.slots.product['prism-garden'].themes, ['aurora', 'earth', 'ocean', 'sunset', 'amethyst', 'midnight']);
  assert.deepEqual(tokens.slots.client['tax-client'].themes, ['espresso', 'ivory', 'onyx']);
  const before = JSON.stringify({ brand: tokens.brand, palettes: tokens.palettes, scales: tokens.scales, contract: tokens.contract });
  const added = structuredClone(tokens);
  const aurora = { ...structuredClone(theme(added, 'wireframe')), name: 'aurora', label: 'Aurora', kind: 'product', fonts: { heading: "'Cormorant Garamond', Georgia, serif" } };
  added.themes.push(aurora);
  assert.deepEqual(validate(added), [], 'a slotted product theme is one new file');
  assert.equal(JSON.stringify({ brand: added.brand, palettes: added.palettes, scales: added.scales, contract: added.contract }), before);
  assert.match(outputs(added)['dist/themes/aurora.css'], /\[data-theme="aurora"\]/);
  assert.match(problems((t) => t.themes.push({ ...aurora, name: 'neon' })), /neon: a product theme needs a slot/);
  assert.match(problems((t) => t.themes.push({ ...aurora, kind: 'mood' })), /kind must be one of/);
});

test('fonts follow the brand kit; a product may override only its heading font', () => {
  const { scales } = loadTokens();
  assert.match(scales.font.serif, /^Georgia/);
  assert.match(scales.font.sans, /^'Avenir Next'/);
  assert.match(scales.font.mono, /monospace$/);
  assert.equal(scales.font.heading, undefined, 'headings inherit the body font unless a theme overrides them');
  assert.match(read('components/components.css'), /h4 \{[^}]*font-family: var\(--font-heading, inherit\);/);
  const tokens = structuredClone(loadTokens());
  theme(tokens, 'wireframe').fonts = { heading: 'Georgia, serif' };
  assert.match(outputs(tokens)['dist/tokens.css'], /\[data-theme="wireframe"\] \{\n  color-scheme: light;[^}]*--font-heading: Georgia, serif;/);
  assert.match(problems((t) => (theme(t, 'wireframe').fonts = { heading: 'Georgia', sans: 'Inter' })), /may override only its heading font/);
  assert.match(problems((t) => (theme(t, 'wireframe').fonts = { heading: '' })), /fonts.heading must be a font stack/);
  assert.match(problems((t) => (theme(t, 'wireframe').fonts = { heading: 'Lora; } body { display: none' })), /may not contain/);
});

test('text and background pairs meet AA in every theme and mode', () => {
  assert.deepEqual(validate(loadTokens()), []);
  const report = read('docs/contrast.md');
  for (const heading of ['## GemsForge, light', '## GemsForge, dark', '## Wireframe, light', '## Wireframe, dark']) assert.ok(report.includes(heading), heading);
  assert.ok(!report.includes('**Fail**'));
});

test('outputs tokens.css and a DTCG file that keeps brand aliases', () => {
  const css = read('dist/tokens.css');
  assert.match(css, /\[data-theme="wireframe"\]/);
  const dtcg = JSON.parse(read('dist/tokens.dtcg.json'));
  assert.deepEqual(dtcg.brand.forest, { $type: 'color', $value: '#365e3c' });
  assert.deepEqual(dtcg.theme.gemsforge.light.accent, { $type: 'color', $value: '{brand.forest}' });
  assert.deepEqual(dtcg.theme.wireframe.dark.bg, { $type: 'color', $value: '{palette.grey.950}' });
  assert.deepEqual(dtcg.scale.fw.title, { $type: 'fontWeight', $value: 600 });
  assert.deepEqual(dtcg.scale.space['4'], { $type: 'dimension', $value: '16px' });
  assert.deepEqual(dtcg.scale.ease.standard, { $type: 'cubicBezier', $value: [0.2, 0, 0, 1] });
  assert.deepEqual(dtcg.scale.fs.h1, { $value: 'clamp(44px, 5.6vw, 76px)' }, 'non-px CSS values stay untyped');
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.exports['./tokens.dtcg.json'], './dist/tokens.dtcg.json');
});

test('client theme files carry no brand-kit variables', () => {
  const files = outputs(loadTokens());
  for (const name of ['espresso', 'ivory', 'onyx', 'wireframe', 'devwiki']) assert.ok(!files[`dist/themes/${name}.css`].includes('--brand-'), `${name}.css`);
  assert.ok(files['dist/themes/gemsforge.css'].includes('--brand-forest'));
});

test('the catalog offers every theme, and marks the ones with a dark mode', () => {
  const html = read('catalog/index.html');
  for (const t of loadTokens().themes) {
    const option = new RegExp(`<option value="${t.name}"( data-dark)?>`).exec(html);
    assert.ok(option, `catalog lists ${t.name}`);
    assert.equal(Boolean(option[1]), Boolean(t.modes.dark), `${t.name} dark-mode marker`);
  }
});
