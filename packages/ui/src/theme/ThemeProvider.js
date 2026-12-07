// React theme system (GemsForge/ui#4): ThemeProvider, useTheme, ThemeScript, ModeSwitch and ThemeSelect.
// Plain JavaScript with createElement, so the package needs no build step. Markup and styles come from
// @gemsforge/tokens components.css (gf-segmented, gf-field, gf-label, gf-input).
import { createContext, createElement as h, useCallback, useContext, useEffect, useId, useMemo, useState } from 'react';
import {
  BRAND_THEMES,
  DEFAULT_STORAGE_KEY,
  DEFAULT_THEME,
  applyTheme,
  normalizeState,
  readStored,
  resolveMode,
  themeScript,
  writeStored,
} from './script.js';

const ThemeContext = createContext(null);
const DARK_QUERY = '(prefers-color-scheme: dark)';
const browser = () => typeof window !== 'undefined' && typeof document !== 'undefined';
const storage = () => {
  try {
    return browser() ? window.localStorage : null;
  } catch {
    return null;
  }
};

/**
 * <script> for <head>, before the stylesheets: applies the saved theme and mode before the first paint.
 * Give it the same themes, defaults and storageKey as the ThemeProvider.
 */
export function ThemeScript({ nonce, ...options }) {
  return h('script', { nonce, dangerouslySetInnerHTML: { __html: themeScript(options) } });
}

/**
 * Holds the theme and colour mode for the page, saves the choice, and sets data-theme and data-mode
 * on <html>. Mode is "light", "dark" or "system" (follow the OS). Pair it with <ThemeScript> in the
 * document head so the first paint already shows the saved choice.
 */
export function ThemeProvider({ children, themes = BRAND_THEMES, defaultTheme = DEFAULT_THEME, defaultMode = 'system', storageKey = DEFAULT_STORAGE_KEY }) {
  const options = { themes, defaultTheme, defaultMode };
  // The first render matches the server (defaults); the saved choice is read right after mount.
  // ThemeScript has already applied it to <html>, so nothing flashes in between.
  const [state, setState] = useState(() => normalizeState({}, options));
  const [prefersDark, setPrefersDark] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setState(normalizeState(readStored(storage(), storageKey), options));
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  useEffect(() => {
    if (!browser() || !window.matchMedia) return undefined;
    const query = window.matchMedia(DARK_QUERY);
    const update = () => setPrefersDark(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    if (!loaded || !browser()) return;
    applyTheme(document.documentElement, state);
    writeStored(storage(), storageKey, state);
  }, [loaded, state, storageKey]);

  const setTheme = useCallback((theme) => setState((s) => normalizeState({ ...s, theme }, options)), [themes, defaultTheme, defaultMode]); // eslint-disable-line react-hooks/exhaustive-deps
  const setMode = useCallback((mode) => setState((s) => normalizeState({ ...s, mode }, options)), [themes, defaultTheme, defaultMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo(
    () => ({
      theme: state.theme,
      mode: state.mode,
      resolvedMode: resolveMode(state, { themes, prefersDark }),
      hasDark: themes.find((t) => t.name === state.theme)?.dark ?? false,
      themes,
      setTheme,
      setMode,
    }),
    [state, themes, prefersDark, setTheme, setMode],
  );
  return h(ThemeContext.Provider, { value }, children);
}

/** { theme, mode, resolvedMode, hasDark, themes, setTheme, setMode } from the nearest ThemeProvider. */
export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>.');
  return value;
}

const MODE_LABELS = { light: 'Light', dark: 'Dark', system: 'System' };

/**
 * Light, Dark and System as a segmented control: one button each, aria-pressed on the current one.
 * For a theme with a light mode only, it says so instead of offering choices that change nothing.
 */
export function ModeSwitch({ label = 'Colour mode' }) {
  const { mode, setMode, hasDark, themes, theme } = useTheme();
  const id = useId();
  if (!hasDark) {
    const name = themes.find((t) => t.name === theme)?.label ?? theme;
    return h('p', { className: 'gf-fine', id }, `${name} has a light mode only.`);
  }
  return h(
    'div',
    { className: 'gf-segmented', role: 'group', 'aria-label': label },
    ['light', 'dark', 'system'].map((m) =>
      h('button', { key: m, type: 'button', 'aria-pressed': mode === m ? 'true' : 'false', onClick: () => setMode(m) }, MODE_LABELS[m]),
    ),
  );
}

/** A labelled native select of the provider's themes. */
export function ThemeSelect({ label = 'Theme' }) {
  const { theme, setTheme, themes } = useTheme();
  const id = useId();
  return h(
    'div',
    { className: 'gf-field' },
    h('label', { className: 'gf-label', htmlFor: id }, label),
    h(
      'select',
      { id, className: 'gf-input', value: theme, onChange: (e) => setTheme(e.target.value) },
      themes.map((t) => h('option', { key: t.name, value: t.name }, t.label)),
    ),
  );
}
