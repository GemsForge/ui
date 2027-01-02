// Tamagui adapter (GemsForge/ui#6 later item, built for #14): tokens, fonts, media and light_/dark_ sub-themes
// generated from the tokens, as plain JSON; a changed token changes the adapter on the next build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadTokens, outputs } from '../scripts/build.mjs';

const build = (tokens = loadTokens()) => {
  const files = outputs(tokens);
  return { json: JSON.parse(files['dist/tokens.json']), tamagui: JSON.parse(files['dist/tamagui/tamagui.json']), files };
};

test('every theme has light_ and dark_ Tamagui sub-themes; light-only themes repeat light', () => {
  const { json, tamagui } = build();
  const expected = Object.keys(json.themes).flatMap((n) => [`light_${n}`, `dark_${n}`]);
  assert.deepEqual(Object.keys(tamagui.themes).sort(), expected.sort());
  for (const [name, theme] of Object.entries(json.themes)) {
    if (!theme.modes.dark) assert.deepEqual(tamagui.themes[`dark_${name}`], tamagui.themes[`light_${name}`], name);
  }
});

test('themes carry Tamagui\'s standard keys and every semantic colour, as raw hex', () => {
  const { json, tamagui } = build();
  const light = json.themes.gemsforge.modes.light;
  const t = tamagui.themes.light_gemsforge;
  assert.equal(t.background, light.bg);
  assert.equal(t.color, light.ink);
  assert.equal(t.borderColor, light.line);
  assert.equal(t.outlineColor, light.focus);
  assert.equal(t.placeholderColor, light.muted);
  for (const [key, value] of Object.entries(light)) {
    assert.equal(t[key.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase())], value, key);
  }
  for (const theme of Object.values(tamagui.themes)) for (const v of Object.values(theme)) assert.match(v, /^#[0-9a-f]{6}$/i);
});

test('tokens, fonts and media come from the scales', () => {
  const { json, tamagui } = build();
  const s = json.scales;
  const { fs, target, space } = json.sizes.large; // phone apps keep the large size (#289)
  assert.equal(tamagui.tokens.space['4'], 16);
  assert.equal(tamagui.tokens.space['10'], Number.parseFloat(space['10']));
  assert.equal(tamagui.tokens.space.true, 16);
  assert.equal(tamagui.tokens.size.targetMin, Number.parseFloat(target.min));
  assert.deepEqual(tamagui.tokens.radius, { ctl: 6, card: 16, panel: 22, pill: 999, true: 6 });
  const body = tamagui.fonts.body;
  assert.equal(body.family, s.font.sans);
  assert.equal(body.size.true, Number.parseFloat(fs.body));
  assert.equal(body.size['9'], 76, 'h1 at its desktop size');
  const sizes = Object.entries(body.size).filter(([k]) => k !== 'true').map(([, v]) => v);
  assert.deepEqual(sizes, [...sizes].sort((a, b) => a - b), 'sizes ascend');
  assert.equal(body.weight['9'], s.fw.title);
  assert.deepEqual(tamagui.media.lg, { minWidth: Number.parseFloat(s.bp.md) });
});

test('a changed token changes the Tamagui adapter on the next build', () => {
  const tokens = loadTokens();
  const brand = tokens.themes.find((t) => t.name === 'gemsforge');
  brand.modes.light.muted = '#4a5550';
  assert.equal(build(tokens).tamagui.themes.light_gemsforge.muted, '#4a5550');
});

test('the committed adapter is current', () => {
  const { files } = build();
  assert.equal(readFileSync(new URL('../dist/tamagui/tamagui.json', import.meta.url), 'utf8'), files['dist/tamagui/tamagui.json']);
});
