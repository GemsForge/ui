'use client';
// React theme system (GemsForge/ui#4): ThemeProvider, useTheme, ThemeScript, ModeSwitch and ThemeSelect.
// Markup and styles come from @gemsforge/tokens components.css (gf-segmented, gf-field, gf-label, gf-input).
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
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
  type Mode,
  type ThemeInfo,
  type ThemeScriptOptions,
  type ThemeState,
} from './script.js';

export interface ThemeContextValue {
  /** The theme name; undefined only when the theme list is empty. */
  theme: string | undefined;
  mode: Mode;
  /** The mode the page shows: light or dark, after following the OS and light-only themes. */
  resolvedMode: 'light' | 'dark';
  hasDark: boolean;
  themes: readonly ThemeInfo[];
  setTheme: (theme: string) => void;
  setMode: (mode: Mode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const DARK_QUERY = '(prefers-color-scheme: dark)';
const browser = () => typeof window !== 'undefined' && typeof document !== 'undefined';
const storage = () => {
  try {
    return browser() ? window.localStorage : null;
  } catch {
    return null;
  }
};

export interface ThemeScriptProps extends ThemeScriptOptions {
  /** CSP nonce for the inline script. */
  nonce?: string;
}

/**
 * <script> for <head>, before the stylesheets: applies the saved theme and mode before the first paint.
 * Give it the same themes, defaults and storageKey as the ThemeProvider.
 */
export function ThemeScript({ nonce, ...options }: ThemeScriptProps) {
  return <script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeScript(options) }} />;
}

export interface ThemeProviderProps {
  children?: ReactNode;
  /** The themes users can pick, default first; see themesFromTokens(). */
  themes?: readonly ThemeInfo[];
  defaultTheme?: string;
  defaultMode?: Mode;
  /** localStorage key for the saved choice. */
  storageKey?: string;
}

/**
 * Holds the theme and colour mode for the page, saves the user's choice, and sets data-theme and data-mode
 * on <html>. Mode is "light", "dark" or "system" (follow the OS). Pair it with <ThemeScript> in the
 * document head so the first paint already shows the saved choice.
 */
export function ThemeProvider({ children, themes = BRAND_THEMES, defaultTheme = DEFAULT_THEME, defaultMode = 'system', storageKey = DEFAULT_STORAGE_KEY }: ThemeProviderProps) {
  const options = { themes, defaultTheme, defaultMode };
  // The first render matches the server (defaults); the saved choice is read right after mount.
  // ThemeScript has already applied it to <html>, so nothing flashes in between.
  const [state, setState] = useState<ThemeState>(() => normalizeState({}, options));
  const [prefersDark, setPrefersDark] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // The latest state, so a user's choice can be saved straight away (outside a state updater).
  const stateRef = useRef(state);

  useEffect(() => {
    const saved = normalizeState(readStored(storage(), storageKey), options);
    stateRef.current = saved;
    setState(saved);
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
  }, [loaded, state]);

  // Only a user's choice is saved. Defaults are never written, so a user who has not chosen keeps
  // following the app's defaults if they change later.
  const choose = useCallback(
    (patch: Partial<ThemeState>) => {
      const next = normalizeState({ ...stateRef.current, ...patch }, options);
      stateRef.current = next;
      setState(next);
      writeStored(storage(), storageKey, next);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [themes, defaultTheme, defaultMode, storageKey],
  );
  const setTheme = useCallback((theme: string) => choose({ theme }), [choose]);
  const setMode = useCallback((mode: Mode) => choose({ mode }), [choose]);

  const value = useMemo<ThemeContextValue>(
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
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** { theme, mode, resolvedMode, hasDark, themes, setTheme, setMode } from the nearest ThemeProvider. */
export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>.');
  return value;
}

const MODE_LABELS: Record<Mode, string> = { light: 'Light', dark: 'Dark', system: 'System' };

/**
 * Light, Dark and System as a segmented control: one button each, aria-pressed on the current one.
 * For a theme with a light mode only, it says so instead of offering choices that change nothing.
 */
export function ModeSwitch({ label = 'Colour mode' }: { label?: string }) {
  const { mode, setMode, hasDark, themes, theme } = useTheme();
  const id = useId();
  if (!hasDark) {
    const name = themes.find((t) => t.name === theme)?.label ?? theme;
    return (
      <p className="gf-fine" id={id}>
        {`${name} has a light mode only.`}
      </p>
    );
  }
  return (
    <div className="gf-segmented" role="group" aria-label={label}>
      {(['light', 'dark', 'system'] as const).map((m) => (
        <button key={m} type="button" aria-pressed={mode === m ? 'true' : 'false'} onClick={() => setMode(m)}>
          {MODE_LABELS[m]}
        </button>
      ))}
    </div>
  );
}

/** A labelled native select of the provider's themes. */
export function ThemeSelect({ label = 'Theme' }: { label?: string }) {
  const { theme, setTheme, themes } = useTheme();
  const id = useId();
  return (
    <div className="gf-field">
      <label className="gf-label" htmlFor={id}>
        {label}
      </label>
      <select id={id} className="gf-input" value={theme} onChange={(e) => setTheme(e.target.value)}>
        {themes.map((t) => (
          <option key={t.name} value={t.name}>
            {t.label}
          </option>
        ))}
      </select>
    </div>
  );
}
