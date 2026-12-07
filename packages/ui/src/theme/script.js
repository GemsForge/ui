// Framework-free theme state (GemsForge/ui#4): what is stored, how it is applied to <html>, and the
// inline script that applies it before the first paint so the page never flashes the wrong theme.

export const MODES = ['light', 'dark', 'system'];
export const DEFAULT_STORAGE_KEY = 'gf-theme';
export const DEFAULT_THEME = 'gemsforge';

/** The GemsForge brand theme, used when no theme list is given. */
export const BRAND_THEMES = [{ name: DEFAULT_THEME, label: 'GemsForge', dark: true }];

/**
 * Turns @gemsforge/tokens/tokens.json into the theme list the provider and selector use:
 * [{ name, label, kind, dark }], with the default theme first.
 */
export function themesFromTokens(tokensJson) {
  return Object.entries(tokensJson?.themes ?? {})
    .map(([name, t]) => ({ name, label: t.label ?? name, kind: t.kind, dark: Boolean(t.modes?.dark), default: Boolean(t.default) }))
    .sort((a, b) => Number(b.default) - Number(a.default));
}

/** Keeps a stored or requested state inside the known themes and modes. */
export function normalizeState(state, { themes = BRAND_THEMES, defaultTheme = DEFAULT_THEME, defaultMode = 'system' } = {}) {
  const names = themes.map((t) => t.name);
  const theme = names.includes(state?.theme) ? state.theme : names.includes(defaultTheme) ? defaultTheme : names[0];
  const mode = MODES.includes(state?.mode) ? state.mode : MODES.includes(defaultMode) ? defaultMode : 'system';
  return { theme, mode };
}

/** Reads the saved state; returns {} when storage is unavailable or holds something else. */
export function readStored(storage, key = DEFAULT_STORAGE_KEY) {
  try {
    const value = JSON.parse(storage?.getItem(key) ?? '{}');
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

export function writeStored(storage, key, state) {
  try {
    storage?.setItem(key, JSON.stringify({ theme: state.theme, mode: state.mode }));
  } catch {
    // Private browsing or a full quota: the choice lasts for this page only.
  }
}

/** Sets data-theme and data-mode on an element (normally <html>). "system" removes data-mode so CSS follows the OS. */
export function applyTheme(element, { theme, mode }) {
  if (!element) return;
  element.setAttribute('data-theme', theme);
  if (mode === 'light' || mode === 'dark') element.setAttribute('data-mode', mode);
  else element.removeAttribute('data-mode');
}

/** The mode the page shows: the forced mode, else the OS preference; light for a theme without dark mode. */
export function resolveMode({ mode, theme }, { themes = BRAND_THEMES, prefersDark = false } = {}) {
  const hasDark = themes.find((t) => t.name === theme)?.dark ?? false;
  if (!hasDark) return 'light';
  if (mode === 'light' || mode === 'dark') return mode;
  return prefersDark ? 'dark' : 'light';
}

/**
 * The inline script for <head>, placed before the stylesheets. It reads the saved choice and sets
 * data-theme and data-mode before the page paints. Every value is serialized as JSON and "<" is
 * escaped, so the output is safe inside a <script> element.
 */
export function themeScript({ themes = BRAND_THEMES, defaultTheme = DEFAULT_THEME, defaultMode = 'system', storageKey = DEFAULT_STORAGE_KEY } = {}) {
  const config = JSON.stringify({ k: storageKey, t: themes.map((t) => t.name), d: normalizeState({}, { themes, defaultTheme, defaultMode }) });
  const code =
    `(function(c){try{var s={};try{s=JSON.parse(localStorage.getItem(c.k)||"{}")||{}}catch(e){}` +
    `var t=c.t.indexOf(s.theme)>-1?s.theme:c.d.theme,m=["light","dark","system"].indexOf(s.mode)>-1?s.mode:c.d.mode,` +
    `e=document.documentElement;e.setAttribute("data-theme",t);` +
    `if(m==="system")e.removeAttribute("data-mode");else e.setAttribute("data-mode",m)}catch(e){}})(${config});`;
  return code.replace(/</g, '\\u003c');
}
