// Per-user accent colours that keep WCAG 2.2 AA (GemsForge/ui#4). A user picks any colour; this
// returns the accent tokens adjusted just enough to pass on the theme's own surfaces.
import { contrast, parseHex } from '@gemsforge/tokens/color';

const WHITE = '#ffffff';
const INK = '#111111';

type Hsl = [number, number, number];

function toHsl(hex: string): Hsl {
  const [r, g, b] = parseHex(hex).slice(0, 3).map((c) => c / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function toHex([h, s, l]: Hsl): string {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return '#' + [f(0), f(8), f(4)].map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('');
}

/** Moves lightness in steps of 1% (darker or lighter) until test(hex) passes; returns null if it never does. */
function adjust(hex: string, direction: number, test: (candidate: string) => boolean): string | null {
  const [h, s, l] = toHsl(hex);
  for (let step = 0; step <= 100; step++) {
    const next = Math.min(1, Math.max(0, l + direction * step * 0.01));
    const candidate = toHex([h, s, next]);
    if (test(candidate)) return candidate;
    if (step > 0 && (next === 0 || next === 1)) break; // reached black or white
  }
  return null;
}

const passes = (fg: string, backgrounds: readonly string[], min: number) => backgrounds.every((bg) => contrast(fg, bg) >= min);

/** Accent tokens for one theme mode, keyed by token name without "--". */
export interface AccentTokens {
  accent: string;
  'accent-hover': string;
  'accent-text': string;
  'on-accent': string;
  focus: string;
}

/**
 * Derives accent tokens from a user's colour for one theme mode.
 * `surfaces` are the theme's own backgrounds for that mode (at least --bg and --surface).
 * Returns { accent, 'accent-hover', 'accent-text', 'on-accent', focus }:
 * - text on the accent fill (on-accent) reaches 4.5:1 on accent and accent-hover;
 * - accent-text reaches 4.5:1 on every surface; focus reaches 3:1 on every surface.
 * Colours move only in lightness, so the hue the user picked is kept.
 */
export function deriveAccentTokens(color: string, { surfaces, mode = 'light' }: { surfaces?: readonly string[]; mode?: 'light' | 'dark' } = {}): AccentTokens {
  // Contrast is measured on opaque colours, so a translucent pick would pass here and fail on screen.
  if (parseHex(color)[3] < 1) throw new Error(`Accent colours must be opaque: ${color}.`);
  if (color.length === 9) color = color.slice(0, 7); // #rrggbbff: drop the opaque alpha
  if (!Array.isArray(surfaces) || surfaces.length === 0) throw new Error('deriveAccentTokens needs the theme surfaces for this mode.');
  const dark = mode === 'dark';
  const away = dark ? 1 : -1; // light mode: darker passes more easily; dark mode: lighter does

  // Fill: keep the user's colour if white or near-black text passes on it, otherwise move it.
  const onFor = (fill: string) => (contrast(WHITE, fill) >= contrast(INK, fill) ? WHITE : INK);
  const fillOk = (fill: string) => contrast(onFor(fill), fill) >= 4.5;
  const accent = fillOk(color) ? color : adjust(color, -1, fillOk) ?? adjust(color, 1, fillOk);
  if (!accent) throw new Error(`No AA-safe accent fill found for ${color}.`);
  const onAccent = onFor(accent);
  // Hover: a few percent further from the text colour, still passing.
  const hoverDir = onAccent === WHITE ? -1 : 1;
  const hoverOk = (h: string) => h !== accent && contrast(onAccent, h) >= 4.5;
  // Prefer 8% further from the text colour; at black or white, step the other way while the text still passes.
  const [hh, hs, hl] = toHsl(accent);
  const shift = (dir: number) => toHex([hh, hs, Math.min(1, Math.max(0, hl + dir * 0.08))]);
  const hover = [shift(hoverDir), shift(-hoverDir)].find(hoverOk) ?? adjust(accent, hoverDir, hoverOk) ?? adjust(accent, -hoverDir, hoverOk) ?? accent;

  const textOk = (c: string) => passes(c, surfaces, 4.5);
  const accentText = textOk(color) ? color : adjust(color, away, textOk);
  const focusOk = (c: string) => passes(c, surfaces, 3);
  const focus = focusOk(color) ? color : adjust(color, away, focusOk);
  if (!accentText || !focus) throw new Error(`No AA-safe accent found for ${color} on ${surfaces.join(', ')}.`);
  return { accent, 'accent-hover': hover, 'accent-text': accentText, 'on-accent': onAccent, focus };
}

/** Writes derived accent tokens as custom properties on an element (normally <html>); pass null to remove them. */
export function applyAccent(element: ElementCSSInlineStyle, tokens: AccentTokens | null | undefined): void {
  for (const name of ['accent', 'accent-hover', 'accent-text', 'on-accent', 'focus'] as const) {
    if (tokens?.[name]) element.style.setProperty(`--${name}`, tokens[name]);
    else element.style.removeProperty(`--${name}`);
  }
}
