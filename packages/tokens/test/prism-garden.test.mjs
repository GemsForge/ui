// Prism Garden, Aura Logbook's theme family (GemsForge/ui#175): the six themes exist in light and dark and keep
// the colours Aura shows. The table is copied from GemsForge/aura-logbook-api aura-ui/src/theme/interfaceThemes.ts;
// change it only with a design decision that also changes Aura.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTokens, outputs } from '../scripts/build.mjs';

const ROLES = ['bg', 'surface', 'surface-2', 'line', 'control-line', 'ink', 'muted', 'accent', 'on-accent', 'focus', 'danger'];
const AURA = {
  aurora: {
    light: '#FBF6EC #FFFCF7 #F0E7D9 #CFC1AF #8D8177 #352D2C #665D56 #7E5D7B #FFFFFF #4C3451 #A3271E',
    dark: '#170F26 #211640 #30214B #59476C #7D6E8C #FBF6FF #D2C5E0 #B58BE6 #1D1230 #FFD58D #FFB4AB',
  },
  earth: {
    light: '#F4F5EF #FCFDF8 #E7EDE2 #C8D3C6 #758375 #26342B #536257 #486649 #FFFFFF #314A33 #A3271E',
    dark: '#1C2A22 #28392F #354A3D #596D5F #889689 #F7F4EA #D3D9CB #D5C5A1 #26362D #F5D58A #FFB4AB',
  },
  ocean: {
    light: '#EFF7F8 #FCFFFF #DFF0F2 #BCD3D9 #6C858D #16313B #4E6870 #266B7A #FFFFFF #194A58 #A3271E',
    dark: '#0C2233 #102B43 #193A53 #3B6172 #688794 #F1FAFC #C5DDE1 #8CC8D5 #102B3A #F6D89A #FFB4AB',
  },
  sunset: {
    light: '#FFF4ED #FFFCF8 #F9E5D9 #E2C4B9 #9B7C75 #3B2630 #735A60 #985036 #FFFFFF #713B31 #A3271E',
    dark: '#351E2B #542A3A #69394B #865466 #B08D96 #FFF7EF #EBD5C8 #F3C37A #3B2530 #FFE1A5 #FFB4AB',
  },
  amethyst: {
    light: '#F7F2FA #FFFCFF #EDE3F4 #D8C8E1 #88728F #30243B #685870 #70458F #FFFFFF #51326D #A3271E',
    dark: '#21182F #302044 #412B59 #665079 #8B799A #FBF5FF #D7C9E4 #D6B8E8 #2C1B3D #FFE0A1 #FFB4AB',
  },
  midnight: {
    light: '#F1F4FB #FBFCFF #E1E8F4 #C5D0E2 #738198 #1B2539 #53617A #405689 #FFFFFF #2A3C64 #A3271E',
    dark: '#0E1529 #11182F #1D2945 #3F4D72 #687492 #F3F5FF #C5CDE5 #AAB4E6 #17213B #F5D28B #FFB4AB',
  },
};
const tokens = loadTokens();
const theme = (name) => tokens.themes.find((t) => t.name === name);

test('every Prism Garden slot has a product theme with light and dark modes', () => {
  assert.deepEqual(Object.keys(AURA).sort(), [...tokens.slots.product['prism-garden'].themes].sort());
  for (const name of Object.keys(AURA)) {
    assert.equal(theme(name)?.kind, 'product', name);
    assert.deepEqual(Object.keys(theme(name).modes), ['light', 'dark'], name);
  }
});

test('the themes keep the colours Aura shows', () => {
  for (const [name, modes] of Object.entries(AURA)) {
    for (const [mode, values] of Object.entries(modes)) {
      const colors = theme(name).modes[mode];
      assert.deepEqual(ROLES.map((r) => colors[r]), values.split(' '), `${name}/${mode}`);
      assert.equal(colors.heading, colors.ink, `${name}/${mode} heading`);
      assert.equal(colors['accent-text'], colors.accent, `${name}/${mode} accent text`);
    }
  }
});

test('only the heading font differs from the library, and it falls back to Georgia', () => {
  const files = outputs(tokens);
  for (const name of Object.keys(AURA)) {
    assert.deepEqual(theme(name).fonts, { heading: "'Cormorant Garamond', Georgia, serif" }, name);
    assert.ok(!files[`dist/themes/${name}.css`].includes('--brand-'), `${name}.css carries no brand-kit variables`);
  }
});
