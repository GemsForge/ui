// Theme system (GemsForge/ui#4): no-flash script, provider, mode switch, theme selector, accent colours.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { JSDOM } from 'jsdom';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { contrast } from '@gemsforge/tokens/color';
import {
  ThemeProvider, ThemeScript, ModeSwitch, ThemeSelect, useTheme,
  themeScript, themesFromTokens, normalizeState, resolveMode, deriveAccentTokens, applyAccent,
} from '@gemsforge/ui/theme';

const require = createRequire(import.meta.url);
const tokens = JSON.parse(readFileSync(require.resolve('@gemsforge/tokens/tokens.json'), 'utf8'));
const themes = themesFromTokens(tokens);

/** Runs the inline script against a fake <html> and storage, as the browser would before paint. */
function runScript(code, stored) {
  const attrs = {};
  const documentElement = { setAttribute: (k, v) => (attrs[k] = v), removeAttribute: (k) => delete attrs[k] };
  const localStorage = { getItem: () => stored };
  runInNewContext(code, { document: { documentElement }, localStorage, JSON });
  return attrs;
}

test('themes come from @gemsforge/tokens, default first', () => {
  assert.equal(themes[0].name, 'gemsforge');
  assert.equal(themes[0].dark, true);
  for (const t of themes) assert.equal(t.dark, Boolean(tokens.themes[t.name].modes.dark));
});

test('the head script applies the saved choice before paint', () => {
  const code = themeScript({ themes });
  assert.deepEqual(runScript(code, null), { 'data-theme': 'gemsforge' }, 'nothing saved: default theme, system mode');
  assert.deepEqual(runScript(code, JSON.stringify({ theme: 'espresso', mode: 'dark' })), { 'data-theme': 'espresso', 'data-mode': 'dark' });
  assert.deepEqual(runScript(code, JSON.stringify({ theme: 'gemsforge', mode: 'light' })), { 'data-theme': 'gemsforge', 'data-mode': 'light' });
  assert.deepEqual(runScript(code, JSON.stringify({ theme: 'nope', mode: 'sepia' })), { 'data-theme': 'gemsforge' }, 'unknown values fall back');
  assert.deepEqual(runScript(code, '{not json'), { 'data-theme': 'gemsforge' }, 'broken storage never throws');
});

test('the head script is safe inside <script>', () => {
  const code = themeScript({ themes: [{ name: '</script><script>alert(1)</script>', label: 'x' }], defaultTheme: 'x', storageKey: '<k>' });
  assert.ok(!code.includes('<'), code);
  const html = renderToString(h(ThemeScript, { themes, nonce: 'n1' }));
  assert.match(html, /^<script nonce="n1">\(function\(c\)/);
});

test('state stays inside known themes and modes', () => {
  assert.deepEqual(normalizeState({ theme: 'onyx', mode: 'dark' }, { themes }), { theme: 'onyx', mode: 'dark' });
  assert.deepEqual(normalizeState({ theme: 'x', mode: 'x' }, { themes, defaultMode: 'light' }), { theme: 'gemsforge', mode: 'light' });
  assert.equal(resolveMode({ theme: 'gemsforge', mode: 'system' }, { themes, prefersDark: true }), 'dark');
  assert.equal(resolveMode({ theme: 'gemsforge', mode: 'system' }, { themes, prefersDark: false }), 'light');
  assert.equal(resolveMode({ theme: 'espresso', mode: 'dark' }, { themes }), 'light', 'a light-only theme stays light');
});

/** A browser-like page: jsdom with localStorage and a controllable dark-mode preference. */
async function page({ stored = null, prefersDark = false } = {}) {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'https://example.test/', pretendToBeVisual: true });
  const listeners = new Set();
  const query = { matches: prefersDark, addEventListener: (_, f) => listeners.add(f), removeEventListener: (_, f) => listeners.delete(f) };
  dom.window.matchMedia = () => query;
  if (stored) dom.window.localStorage.setItem('gf-theme', JSON.stringify(stored));
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  let current;
  function Probe() {
    current = useTheme();
    return null;
  }
  const root = createRoot(dom.window.document.getElementById('root'));
  await act(async () => root.render(h(ThemeProvider, { themes }, h(ThemeSelect), h(ModeSwitch), h(Probe))));
  const html = dom.window.document.documentElement;
  const setOsDark = async (dark) => act(async () => {
    query.matches = dark;
    for (const f of listeners) f();
  });
  return { dom, html, act, root, theme: () => current, setOsDark, $: (s) => dom.window.document.querySelector(s), $$: (s) => [...dom.window.document.querySelectorAll(s)] };
}

test('ThemeProvider applies and saves the choice; mode switch and selector drive it', async () => {
  const p = await page({ stored: { theme: 'gemsforge', mode: 'dark' } });
  assert.equal(p.html.getAttribute('data-theme'), 'gemsforge');
  assert.equal(p.html.getAttribute('data-mode'), 'dark');
  assert.equal(p.theme().resolvedMode, 'dark');

  const buttons = p.$$('.gf-segmented button');
  assert.deepEqual(buttons.map((b) => b.textContent), ['Light', 'Dark', 'System']);
  assert.deepEqual(buttons.map((b) => b.getAttribute('aria-pressed')), ['false', 'true', 'false']);
  assert.equal(p.$('.gf-segmented').getAttribute('role'), 'group');
  assert.equal(p.$('.gf-segmented').getAttribute('aria-label'), 'Colour mode');
  assert.ok(buttons.every((b) => b.getAttribute('type') === 'button'));

  await p.act(async () => buttons[2].click());
  assert.equal(p.html.hasAttribute('data-mode'), false, 'system lets CSS follow the OS');
  assert.equal(p.theme().resolvedMode, 'light');
  await p.setOsDark(true);
  assert.equal(p.theme().resolvedMode, 'dark', 'system mode follows an OS change live');
  assert.deepEqual(JSON.parse(p.dom.window.localStorage.getItem('gf-theme')), { theme: 'gemsforge', mode: 'system' });

  const select = p.$('select');
  const label = p.$(`label[for="${select.id}"]`);
  assert.equal(label.textContent, 'Theme', 'the select has a visible label');
  assert.deepEqual([...select.options].map((o) => o.value), themes.map((t) => t.name));
  await p.act(async () => {
    select.value = 'ivory';
    select.dispatchEvent(new p.dom.window.Event('change', { bubbles: true }));
  });
  assert.equal(p.html.getAttribute('data-theme'), 'ivory');
  assert.equal(p.theme().resolvedMode, 'light');
  assert.match(p.$('.gf-fine').textContent, /Ivory has a light mode only/, 'no mode buttons for a light-only theme');
  assert.equal(p.$$('.gf-segmented').length, 0);
  await p.act(async () => p.root.unmount());
});

test('only a user choice is saved; defaults and fallbacks are never written', async () => {
  const fresh = await page();
  assert.equal(fresh.dom.window.localStorage.getItem('gf-theme'), null, 'nothing saved before the user chooses');
  assert.equal(fresh.html.getAttribute('data-theme'), 'gemsforge', 'the default is still applied');
  await fresh.act(async () => fresh.$$('.gf-segmented button')[2].click());
  assert.deepEqual(JSON.parse(fresh.dom.window.localStorage.getItem('gf-theme')), { theme: 'gemsforge', mode: 'system' }, 'picking the default still counts as a choice');
  await fresh.act(async () => fresh.root.unmount());

  const stale = await page({ stored: { theme: 'retired', mode: 'dark' } });
  assert.equal(stale.html.getAttribute('data-theme'), 'gemsforge', 'an unknown saved theme falls back');
  assert.deepEqual(JSON.parse(stale.dom.window.localStorage.getItem('gf-theme')), { theme: 'retired', mode: 'dark' }, 'the fallback is not written over the saved value');
  await stale.act(async () => stale.root.unmount());
});

test('the first render matches the server, so hydration never mismatches', () => {
  const html = renderToString(h(ThemeProvider, { themes }, h(ModeSwitch)));
  assert.match(html, /aria-pressed="true"[^>]*>System</, 'server renders the default mode');
});

test('useTheme outside a provider says how to fix it', () => {
  const Lonely = () => (useTheme(), null);
  assert.throws(() => renderToString(h(Lonely)), /inside <ThemeProvider>/);
});

const modes = (name) => tokens.themes[name].modes;
const samples = ['#365e3c', '#ffd400', '#00b3ff', '#ff3b30', '#7a5cff', '#ffffff', '#000000', '#8fc49a', '#e0e0e0', '#2b2b2b'];

test('per-user accents keep AA in every theme and mode', () => {
  for (const [name, t] of Object.entries(tokens.themes)) {
    for (const [mode, v] of Object.entries(t.modes)) {
      const surfaces = [v.bg, v.surface, v['surface-2']];
      for (const color of samples) {
        const a = deriveAccentTokens(color, { surfaces, mode });
        const at = `${color} in ${name}/${mode}`;
        assert.ok(contrast(a['on-accent'], a.accent) >= 4.5, `on-accent on accent, ${at}`);
        assert.ok(contrast(a['on-accent'], a['accent-hover']) >= 4.5, `on-accent on hover, ${at}`);
        assert.notEqual(a['accent-hover'], a.accent, `hover differs, ${at}`);
        for (const s of surfaces) {
          assert.ok(contrast(a['accent-text'], s) >= 4.5, `accent-text on ${s}, ${at}`);
          assert.ok(contrast(a.focus, s) >= 3, `focus on ${s}, ${at}`);
        }
      }
    }
  }
});

test('an accent that already passes is kept as picked', () => {
  const a = deriveAccentTokens('#365e3c', { surfaces: [modes('gemsforge').light.bg, modes('gemsforge').light.surface] });
  assert.equal(a.accent, '#365e3c');
  assert.equal(a['accent-text'], '#365e3c');
  assert.equal(a['on-accent'], '#ffffff');
  assert.throws(() => deriveAccentTokens('#365e3c'), /needs the theme surfaces/);
  assert.throws(() => deriveAccentTokens('green', { surfaces: ['#ffffff'] }), /Not a hex colour/);
  assert.throws(() => deriveAccentTokens('#1a73e880', { surfaces: ['#ffffff'] }), /must be opaque/, 'translucent colours would pass on paper only');
  assert.equal(deriveAccentTokens('#365e3cff', { surfaces: [modes('gemsforge').light.bg] }).accent, '#365e3c', 'an opaque alpha is dropped');
});

test('applyAccent writes and clears the accent properties', () => {
  const { window } = new JSDOM('<html></html>');
  const el = window.document.documentElement;
  applyAccent(el, deriveAccentTokens('#7a5cff', { surfaces: ['#ffffff'] }));
  assert.match(el.style.getPropertyValue('--accent'), /^#/);
  applyAccent(el, null);
  assert.equal(el.style.getPropertyValue('--accent'), '');
});
