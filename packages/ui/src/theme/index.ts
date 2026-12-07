// @gemsforge/ui/theme: the theme system (GemsForge/ui#4).
export { ThemeProvider, ThemeScript, useTheme, ModeSwitch, ThemeSelect } from './ThemeProvider.js';
export type { ThemeContextValue, ThemeProviderProps, ThemeScriptProps } from './ThemeProvider.js';
export { MODES, BRAND_THEMES, DEFAULT_THEME, DEFAULT_STORAGE_KEY, themesFromTokens, normalizeState, readStored, writeStored, applyTheme, resolveMode, themeScript } from './script.js';
export type { Mode, ThemeInfo, ThemeState, ThemeOptions, ThemeScriptOptions, ThemeStorage, TokensJson } from './script.js';
export { deriveAccentTokens, applyAccent } from './accent.js';
export type { AccentTokens } from './accent.js';
