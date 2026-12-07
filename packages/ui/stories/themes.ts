// The themes and modes @gemsforge/tokens ships, read from its tokens.json so the catalog never drifts.
import tokens from '@gemsforge/tokens/tokens.json';

type Themes = Record<string, { modes: Record<string, unknown> }>;
const themes = (tokens as unknown as { themes: Themes }).themes;

export const THEMES = Object.keys(themes);
export const MODES = ['light', 'dark'] as const;
/** Every theme and mode pair the tokens define (some themes are light only). */
export const PAIRS: [string, string][] = Object.entries(themes).flatMap(([theme, t]) => Object.keys(t.modes).map((mode): [string, string] => [theme, mode]));
