import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrast } from '../scripts/color.mjs';
import { loadTokens, outputs } from '../scripts/build.mjs';

const build = (tokens = loadTokens()) => {
  const files = outputs(tokens);
  return {
    json: JSON.parse(files['dist/tokens.json']),
    material: JSON.parse(files['dist/mui/material.json']),
    joy: JSON.parse(files['dist/mui/joy.json']),
  };
};

test('every theme and mode has a Material and a Joy theme', () => {
  const { json, material, joy } = build();
  assert.deepEqual(Object.keys(material), Object.keys(json.themes));
  for (const [name, theme] of Object.entries(json.themes)) {
    assert.deepEqual(Object.keys(material[name]), Object.keys(theme.modes));
    assert.deepEqual(Object.keys(joy[name].colorSchemes), Object.keys(theme.modes));
  }
});

test('Material palettes, type and shape come from the tokens', () => {
  const { json, material } = build();
  for (const [name, theme] of Object.entries(json.themes)) {
    for (const [mode, t] of Object.entries(theme.modes)) {
      const { palette, typography, shape, components } = material[name][mode];
      assert.equal(palette.mode, mode);
      assert.equal(palette.primary.main, t.accent);
      assert.equal(palette.primary.contrastText, t['on-accent']);
      assert.equal(palette.error.main, t.danger);
      assert.equal(palette.background.default, t.bg);
      assert.equal(palette.text.primary, t.ink);
      assert.equal(typography.fontFamily, json.scales.font.sans);
      assert.equal(shape.borderRadius, 10);
      const text = components.MuiButton.variants.find((v) => v.props.variant === 'text').style.color;
      assert.equal(text, t['accent-text'], `${name}/${mode} text buttons use --accent-text`);
      assert.match(components.MuiButtonBase.styleOverrides.root['&.Mui-focusVisible'].outline, new RegExp(t.focus));
    }
  }
});

test('every filled colour keeps AA text contrast', () => {
  const { material, joy } = build();
  for (const [name, modes] of Object.entries(material)) {
    for (const [mode, { palette }] of Object.entries(modes)) {
      for (const key of ['primary', 'secondary', 'error', 'warning', 'info', 'success']) {
        const ratio = contrast(palette[key].main, palette[key].contrastText);
        assert.ok(ratio >= 4.5, `${name}/${mode} ${key}: ${ratio.toFixed(2)}`);
      }
    }
  }
  for (const [name, { colorSchemes }] of Object.entries(joy)) {
    for (const [mode, { palette }] of Object.entries(colorSchemes)) {
      for (const key of ['primary', 'neutral', 'danger', 'success', 'warning']) {
        const c = palette[key];
        for (const bg of [c.solidBg, c.solidHoverBg]) {
          const ratio = contrast(bg, c.solidColor);
          assert.ok(ratio >= 4.5, `${name}/${mode} joy ${key}: ${ratio.toFixed(2)}`);
        }
      }
    }
  }
});

test('a product heading font reaches Material headings and Joy display', () => {
  const tokens = loadTokens();
  const wire = tokens.themes.find((t) => t.name === 'wireframe');
  wire.fonts = { heading: "'Test Serif', Georgia, serif" };
  const { material, joy } = build(tokens);
  assert.equal(material.wireframe.light.typography.h1.fontFamily, "'Test Serif', Georgia, serif");
  assert.equal(joy.wireframe.fontFamily.display, "'Test Serif', Georgia, serif");
  assert.equal(material.gemsforge.light.typography.h1.fontFamily, undefined);
});

test('changing a token updates every adapter on the next build', () => {
  const tokens = loadTokens();
  tokens.brand.forest = '#2f5a35';
  tokens.scales.r.ctl = '12px';
  const { material, joy } = build(tokens);
  assert.equal(material.gemsforge.light.palette.primary.main, '#2f5a35');
  assert.equal(joy.gemsforge.colorSchemes.light.palette.primary.solidBg, '#2f5a35');
  assert.equal(material.wireframe.light.shape.borderRadius, 12);
  assert.equal(joy.wireframe.radius.sm, '12px');
});
