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
    // Joy always gets both schemes; a light-only theme repeats its light palette as dark.
    assert.deepEqual(Object.keys(joy[name].colorSchemes).sort(), ['dark', 'light']);
    if (!theme.modes.dark) assert.deepEqual(joy[name].colorSchemes.dark, joy[name].colorSchemes.light, `${name} dark = light`);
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
        const pairs = [
          ['solidColor', 'solidBg'], ['solidColor', 'solidHoverBg'], ['solidColor', 'solidActiveBg'],
          ['plainColor', 'plainHoverBg'], ['plainColor', 'plainActiveBg'], ['outlinedColor', 'outlinedHoverBg'],
          ['outlinedColor', 'outlinedActiveBg'], ['softColor', 'softBg'], ['softColor', 'softHoverBg'],
          ['softActiveColor', 'softActiveBg'],
        ];
        for (const [fg, bg] of pairs) {
          const ratio = contrast(c[bg], c[fg]);
          assert.ok(ratio >= 4.5, `${name}/${mode} joy ${key} ${fg} on ${bg}: ${ratio.toFixed(2)}`);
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

const themesAndModes = (material) =>
  Object.entries(material).flatMap(([name, modes]) => Object.entries(modes).map(([mode, theme]) => ({ name, mode, theme })));

test('Material accent overrides apply only to color="primary", so error and other colours keep MUI\'s rules', () => {
  const { material } = build();
  for (const { name, mode, theme } of themesAndModes(material)) {
    const c = theme.components;
    for (const key of ['MuiCheckbox', 'MuiRadio', 'MuiSwitch', 'MuiIconButton', 'MuiFormLabel', 'MuiInputLabel',
      'MuiOutlinedInput', 'MuiInput', 'MuiFilledInput', 'MuiSlider', 'MuiLinearProgress', 'MuiCircularProgress']) {
      assert.ok(c[key].variants.length > 0, `${name}/${mode} ${key} has variants`);
      for (const v of c[key].variants) assert.deepEqual(v.props, { color: 'primary' }, `${name}/${mode} ${key}`);
    }
    assert.deepEqual(c.MuiTab.variants.map((v) => v.props), [{ textColor: 'primary' }]);
    assert.deepEqual(c.MuiTabs.variants.map((v) => v.props), [{ indicatorColor: 'primary' }]);
    // No unconditional state override: these would beat .Mui-error and color="secondary" / "error".
    for (const key of ['MuiCheckbox', 'MuiRadio', 'MuiTab', 'MuiFormLabel', 'MuiInputLabel', 'MuiSwitch']) {
      assert.equal(c[key].styleOverrides, undefined, `${name}/${mode} ${key} has no root override`);
    }
    assert.deepEqual(Object.keys(c.MuiOutlinedInput.styleOverrides.root), ['& .MuiOutlinedInput-notchedOutline']);
  }
});

test('focused and focused-error inputs: the accent never replaces the error colour', () => {
  const { json, material } = build();
  for (const { name, mode, theme } of themesAndModes(material)) {
    const t = json.themes[name].modes[mode];
    const c = theme.components;
    const focused = [
      [c.MuiOutlinedInput, '&.Mui-focused:not(.Mui-error) .MuiOutlinedInput-notchedOutline', 'borderColor'],
      [c.MuiInput, '&:not(.Mui-error)::after', 'borderBottomColor'],
      [c.MuiFilledInput, '&:not(.Mui-error)::after', 'borderBottomColor'],
      [c.MuiFormLabel, '&.Mui-focused:not(.Mui-error)', 'color'],
      [c.MuiInputLabel, '&.Mui-focused:not(.Mui-error)', 'color'],
    ];
    for (const [comp, selector, prop] of focused) {
      const styles = comp.variants.map((v) => v.style);
      // Every selector in these overrides excludes the error state.
      for (const style of styles) for (const sel of Object.keys(style)) assert.match(sel, /:not\(\.Mui-error\)/, `${name}/${mode} ${sel}`);
      assert.equal(styles[0][selector][prop], t['accent-text'], `${name}/${mode} ${selector}`);
    }
    // Resting outlined inputs use the 3:1 control line.
    assert.equal(c.MuiOutlinedInput.styleOverrides.root['& .MuiOutlinedInput-notchedOutline'].borderColor, t['control-line']);
  }
});

test('Material indicators (tabs, switch, indeterminate checkbox, underline, slider, progress) use --accent-text', () => {
  const { json, material } = build();
  for (const { name, mode, theme } of themesAndModes(material)) {
    const t = json.themes[name].modes[mode];
    const text = t['accent-text'];
    const c = theme.components;
    const style = (key) => c[key].variants[0].style;
    assert.equal(style('MuiTabs')['& .MuiTabs-indicator'].backgroundColor, text);
    assert.equal(style('MuiTab')['&.Mui-selected'].color, text);
    assert.equal(style('MuiCheckbox')['&.Mui-checked, &.MuiCheckbox-indeterminate'].color, text);
    assert.equal(style('MuiRadio')['&.Mui-checked'].color, text);
    assert.equal(style('MuiSwitch')['& .MuiSwitch-switchBase.Mui-checked:not(.Mui-disabled)'].color, text);
    assert.equal(style('MuiSwitch')['& .MuiSwitch-switchBase.Mui-checked:not(.Mui-disabled) + .MuiSwitch-track'].backgroundColor, text);
    assert.equal(style('MuiSlider').color, text);
    assert.equal(style('MuiCircularProgress').color, text);
    assert.equal(style('MuiLinearProgress')['& .MuiLinearProgress-bar'].backgroundColor, text);
    assert.ok(contrast(text, t.bg) >= 3 && contrast(text, t.surface) >= 3, `${name}/${mode} indicator is 3:1`);
  }
});

const JOY_KEYS = [
  '50', '100', '200', '300', '400', '500', '600', '700', '800', '900',
  'plainColor', 'plainHoverColor', 'plainHoverBg', 'plainActiveBg', 'plainDisabledColor',
  'outlinedColor', 'outlinedBorder', 'outlinedHoverBg', 'outlinedActiveBg', 'outlinedDisabledColor', 'outlinedDisabledBorder',
  'softColor', 'softBg', 'softHoverBg', 'softActiveColor', 'softActiveBg', 'softDisabledColor', 'softDisabledBg',
  'solidColor', 'solidBg', 'solidHoverBg', 'solidActiveBg', 'solidDisabledColor', 'solidDisabledBg',
  'mainChannel', 'lightChannel', 'darkChannel',
];

test('Joy palettes set every key Joy reads, so nothing falls back to Joy\'s blue and grey defaults', () => {
  const { joy } = build();
  for (const [name, { colorSchemes }] of Object.entries(joy)) {
    for (const [mode, { palette }] of Object.entries(colorSchemes)) {
      for (const key of ['primary', 'neutral', 'danger', 'success', 'warning']) {
        assert.deepEqual(Object.keys(palette[key]).sort(), [...JOY_KEYS].sort(), `${name}/${mode} ${key} keys`);
        for (const k of JOY_KEYS) {
          const v = palette[key][k];
          if (k.endsWith('Channel')) assert.match(v, /^\d{1,3} \d{1,3} \d{1,3}$/, `${name}/${mode} ${key}.${k}`);
          else assert.match(v, /^#[0-9a-f]{6}$/i, `${name}/${mode} ${key}.${k}`);
        }
      }
      for (const k of ['body', 'surface', 'popup', 'level1', 'level2', 'level3', 'tooltip', 'backdrop']) {
        assert.ok(palette.background[k] && !palette.background[k].includes('var('), `${name}/${mode} background.${k}`);
      }
      for (const k of ['primary', 'secondary', 'tertiary', 'icon']) assert.ok(palette.text[k], `${name}/${mode} text.${k}`);
    }
  }
});

test('Joy outlined borders meet 3:1, and status buttons change on hover and press with AA text', () => {
  const { json, joy } = build();
  for (const [name, { colorSchemes }] of Object.entries(joy)) {
    for (const [mode, { palette }] of Object.entries(colorSchemes)) {
      const t = json.themes[name].modes[mode] ?? json.themes[name].modes.light;
      assert.equal(palette.neutral.outlinedBorder, t['control-line']);
      for (const [key, token] of [['danger', 'danger'], ['success', 'ok'], ['warning', 'warn']]) {
        const c = palette[key];
        assert.equal(c.outlinedBorder, t[token]);
        assert.notEqual(c.solidHoverBg, c.solidBg, `${name}/${mode} ${key} hover differs`);
        assert.notEqual(c.solidActiveBg, c.solidHoverBg, `${name}/${mode} ${key} active differs`);
        assert.ok(contrast(c.solidHoverBg, c.solidColor) > contrast(c.solidBg, c.solidColor), `${name}/${mode} ${key} hover steps away from its text`);
      }
      for (const key of ['primary', 'neutral', 'danger', 'success', 'warning']) {
        for (const bg of [t.bg, t.surface]) {
          const ratio = contrast(palette[key].outlinedBorder, bg);
          assert.ok(ratio >= 3, `${name}/${mode} ${key} outlinedBorder: ${ratio.toFixed(2)}`);
        }
      }
    }
  }
});
