// MUI adapters: Material UI theme options and a Joy UI theme, generated from the resolved tokens.
// Plain JSON, so @gemsforge/tokens needs no MUI dependency. Consumers pass the objects to
// createTheme (@mui/material) or extendTheme (@mui/joy).
import { contrast, luminance, parseHex } from '../color.mjs';

const px = (v) => Number.parseFloat(v);
const ms = (v) => Number.parseFloat(v);

const hex2 = (n) => Math.round(n).toString(16).padStart(2, '0');
/** sRGB mix of two opaque colours: t = 0 gives a, t = 1 gives b. */
export function mix(a, b, t) {
  const [x, y] = [parseHex(a), parseHex(b)];
  return `#${[0, 1, 2].map((i) => hex2(x[i] + (y[i] - x[i]) * t)).join('')}`;
}
/** "r g b" channel string, as Joy's *Channel keys expect. */
const rgbChannel = (hex) => parseHex(hex).slice(0, 3).join(' ');
/** Moves a fill away from its text colour (towards black under light text, white under dark), so contrast only rises. */
const away = (fill, on, t) => mix(fill, contrast(on, '#000000') > contrast(on, '#ffffff') ? '#000000' : '#ffffff', t);
/** bg, or the first mix of it towards `safe` that keeps text AA (4.5:1). `safe` must itself be AA with text. */
function readable(bg, text, safe) {
  for (let t = 0; t <= 1; t += 0.05) {
    const c = mix(bg, safe, t);
    if (contrast(c, text) >= 4.5) return c;
  }
  return safe;
}

// Text colour for a filled status colour: the best-contrast choice of white, the mode's ink and its page.
function onFill(fill, mode) {
  return ['#ffffff', mode.ink, mode.bg].reduce((best, c) => (contrast(fill, c) > contrast(fill, best) ? c : best));
}

function materialPalette(name, mode) {
  const status = (key) => ({ main: mode[key], contrastText: onFill(mode[key], mode) });
  return {
    mode: name,
    primary: { main: mode.accent, dark: mode['accent-hover'], contrastText: mode['on-accent'] },
    // Ink on the page colour is AA in every mode by the token contract, so it works as a neutral fill.
    secondary: { main: mode.ink, dark: mode.muted, contrastText: mode.bg },
    error: status('danger'),
    warning: status('warn'),
    info: status('info'),
    success: status('ok'),
    text: { primary: mode.ink, secondary: mode.muted },
    background: { default: mode.bg, paper: mode.surface },
    divider: mode.line,
  };
}

function materialTypography(scales, fonts) {
  const heading = fonts?.heading ? { fontFamily: fonts.heading } : {};
  const title = { fontWeight: Number(scales.fw.title), lineHeight: Number(scales.lh.title), ...heading };
  return {
    fontFamily: scales.font.sans,
    fontWeightRegular: Number(scales.fw.body),
    fontWeightMedium: Number(scales.fw.title),
    fontWeightBold: Number(scales.fw.strong),
    h1: { ...title, fontSize: scales.fs.h1, lineHeight: Number(scales.lh.tight), letterSpacing: scales.tracking.display },
    h2: { ...title, fontSize: scales.fs.h2, lineHeight: Number(scales.lh.tight), letterSpacing: scales.tracking.display },
    h3: { ...title, fontSize: scales.fs.h3 },
    h4: { ...title, fontSize: scales.fs['card-title'] },
    body1: { fontSize: scales.fs.body, lineHeight: Number(scales.lh.body) },
    body2: { fontSize: scales.fs.small, lineHeight: Number(scales.lh.body) },
    caption: { fontSize: scales.fs.caption },
    overline: { fontSize: scales.fs.meta, letterSpacing: scales.tracking.kicker },
    button: { fontWeight: Number(scales.fw.title), textTransform: 'none' },
  };
}

/** Material UI ThemeOptions for one theme and mode: `createTheme(material[theme][mode])`. */
export function materialTheme(scales, theme, modeName) {
  const mode = theme.modes[modeName];
  const text = mode['accent-text'];
  const primary = (style) => ({ props: { color: 'primary' }, style });
  const ring = { outline: `${scales.focus.width} solid ${mode.focus}`, outlineOffset: scales.focus.offset };
  return {
    palette: materialPalette(modeName, mode),
    typography: materialTypography(scales, theme.fonts),
    shape: { borderRadius: px(scales.r.ctl) },
    breakpoints: { values: { xs: 0, sm: px(scales.bp.sm), md: px(scales.bp.md), lg: px(scales.bp.lg), xl: 1536 } },
    transitions: {
      duration: { shortest: ms(scales.dur.fast), shorter: ms(scales.dur.fast), short: ms(scales.dur.base), standard: ms(scales.dur.base) },
      easing: { easeInOut: scales.ease.standard },
    },
    components: {
      // Keyboard focus shows the GemsForge ring (3:1) in addition to MUI's ripple.
      MuiButtonBase: { styleOverrides: { root: { '&.Mui-focusVisible': ring } } },
      MuiButton: {
        styleOverrides: {
          root: {
            minHeight: px(scales.target.min),
            [`@media (pointer: coarse), (max-width: ${px(scales.bp.sm) - 0.02}px)`]: { minHeight: px(scales.target.touch) },
          },
        },
        // primary.main is the accent *fill*; text, outlines and indicators use --accent-text, which is AA on every
        // surface. Each override is scoped to color="primary" (the default) so MUI's error, secondary and status
        // colours keep their own rules.
        variants: [
          { props: { variant: 'text', color: 'primary' }, style: { color: text } },
          { props: { variant: 'outlined', color: 'primary' }, style: { color: text, borderColor: text } },
        ],
      },
      MuiIconButton: { variants: [primary({ color: text })] },
      MuiCssBaseline: { styleOverrides: { a: { color: text } } },
      MuiLink: { styleOverrides: { root: { color: text, textDecorationColor: text } } },
      MuiCheckbox: { variants: [primary({ '&.Mui-checked, &.MuiCheckbox-indeterminate': { color: text } })] },
      MuiRadio: { variants: [primary({ '&.Mui-checked': { color: text } })] },
      MuiSwitch: {
        variants: [primary({
          '& .MuiSwitch-switchBase.Mui-checked:not(.Mui-disabled)': { color: text },
          '& .MuiSwitch-switchBase.Mui-checked:not(.Mui-disabled) + .MuiSwitch-track': { backgroundColor: text },
        })],
      },
      MuiTabs: { variants: [{ props: { indicatorColor: 'primary' }, style: { '& .MuiTabs-indicator': { backgroundColor: text } } }] },
      MuiTab: { variants: [{ props: { textColor: 'primary' }, style: { '&.Mui-selected': { color: text } } }] },
      // Resting input borders use --control-line (3:1 on bg and surface); MUI's hover, focus, error and disabled
      // rules are more specific and still apply.
      MuiOutlinedInput: {
        styleOverrides: { root: { '& .MuiOutlinedInput-notchedOutline': { borderColor: mode['control-line'] } } },
        variants: [primary({ '&.Mui-focused:not(.Mui-error) .MuiOutlinedInput-notchedOutline': { borderColor: text } })],
      },
      MuiInput: { variants: [primary({ '&:not(.Mui-error)::after': { borderBottomColor: text } })] },
      MuiFilledInput: { variants: [primary({ '&:not(.Mui-error)::after': { borderBottomColor: text } })] },
      // InputLabel renders a FormLabel, whose colour comes from the FormControl (primary by default).
      MuiFormLabel: { variants: [primary({ '&.Mui-focused:not(.Mui-error)': { color: text } })] },
      MuiInputLabel: { variants: [primary({ '&.Mui-focused:not(.Mui-error)': { color: text } })] },
      MuiSlider: { variants: [primary({ color: text })] },
      MuiLinearProgress: { variants: [primary({ backgroundColor: mode.tint, '& .MuiLinearProgress-bar': { backgroundColor: text } })] },
      MuiCircularProgress: { variants: [primary({ color: text })] },
      MuiCard: { styleOverrides: { root: { borderRadius: px(scales.r.card) } } },
      MuiDialog: { styleOverrides: { paper: { borderRadius: px(scales.r.panel) } } },
    },
  };
}

// Joy colour scale: 500 is the colour Joy uses as text and lines (input focus highlight, helper text), lighter
// steps mix towards the mode's lightest colour and darker steps towards its darkest.
const STEPS = { 50: 0.92, 100: 0.84, 200: 0.68, 300: 0.48, 400: 0.24, 500: 0, 600: -0.18, 700: -0.36, 800: -0.54, 900: -0.72 };
function joyScale(base, mode) {
  const [dark, light] = [mode.bg, mode.ink].sort((a, b) => luminance(a) - luminance(b));
  return Object.fromEntries(Object.entries(STEPS).map(([k, t]) => [k, t === 0 ? base : mix(base, t > 0 ? light : dark, Math.abs(t))]));
}

// Every key Joy reads for a colour, so none falls back to Joy's default blue or grey.
function joyColor(mode, { base, fill, hover, active, on, text, tint, tintLine, border }) {
  const disabled = mix(mode.muted, mode.surface, 0.5);
  const scale = joyScale(base, mode);
  // Pressed and soft-hover backgrounds step up from the tint but keep the text on them AA.
  const tintHover = readable(mix(tint, tintLine, 0.5), text, tint);
  const tintActive = readable(tintLine, text, tint);
  return {
    ...scale,
    solidBg: fill, solidHoverBg: hover, solidActiveBg: active, solidColor: on,
    solidDisabledBg: mode.line, solidDisabledColor: disabled,
    plainColor: text, plainHoverColor: text, plainHoverBg: tint, plainActiveBg: tintActive, plainDisabledColor: disabled,
    outlinedColor: text, outlinedBorder: border, outlinedHoverBg: tint, outlinedActiveBg: tintActive,
    outlinedDisabledColor: disabled, outlinedDisabledBorder: mode.line,
    softColor: text, softBg: tint, softHoverBg: tintHover, softActiveColor: text, softActiveBg: tintActive,
    softDisabledColor: disabled, softDisabledBg: mode['surface-2'],
    mainChannel: rgbChannel(base), lightChannel: rgbChannel(scale[200]), darkChannel: rgbChannel(scale[700]),
  };
}

function joyPalette(mode) {
  const status = (key) => {
    const fill = mode[key];
    const on = onFill(fill, mode);
    return joyColor(mode, {
      base: fill, fill, hover: away(fill, on, 0.15), active: away(fill, on, 0.3), on, text: fill,
      tint: mode[`${key}-bg`], tintLine: mix(mode[`${key}-bg`], fill, 0.2), border: fill,
    });
  };
  return {
    primary: joyColor(mode, {
      base: mode['accent-text'], fill: mode.accent, hover: mode['accent-hover'],
      active: away(mode['accent-hover'], mode['on-accent'], 0.15), on: mode['on-accent'],
      text: mode['accent-text'], tint: mode.tint, tintLine: mode['tint-line'], border: mode['accent-text'],
    }),
    neutral: joyColor(mode, {
      base: mode.muted, fill: mode.ink, hover: mode.muted, active: away(mode.muted, mode.bg, 0.15), on: mode.bg,
      text: mode.ink, tint: mode['surface-2'], tintLine: mode.line, border: mode['control-line'],
    }),
    danger: status('danger'),
    success: status('ok'),
    warning: status('warn'),
    text: { primary: mode.ink, secondary: mode.muted, tertiary: mode.muted, icon: mode.muted },
    background: {
      body: mode.bg, surface: mode.surface, popup: mode.surface,
      level1: mode['surface-2'], level2: mode.line, level3: mode['line-strong'],
      tooltip: mode.dark, backdrop: `rgba(${rgbChannel(mode.ink)} / 0.25)`,
    },
    divider: mode.line,
    focusVisible: mode.focus,
  };
}

/** Joy UI theme input for one theme, both modes: `extendTheme(joy[theme])`. */
export function joyTheme(scales, theme) {
  const colorSchemes = {};
  for (const [name, mode] of Object.entries(theme.modes)) colorSchemes[name] = { palette: joyPalette(mode) };
  // A light-only theme keeps its light palette when the OS or user picks dark, instead of Joy's default dark scheme.
  colorSchemes.dark ??= { palette: joyPalette(theme.modes.light) };
  return {
    colorSchemes,
    fontFamily: {
      body: scales.font.sans,
      display: theme.fonts?.heading ?? scales.font.serif,
      code: scales.font.mono,
    },
    fontWeight: { md: Number(scales.fw.body), lg: Number(scales.fw.title), xl: Number(scales.fw.strong) },
    radius: { sm: scales.r.ctl, md: scales.r.ctl, lg: scales.r.card, xl: scales.r.panel },
    focus: { thickness: scales.focus.width },
  };
}

/** Files for dist/: one Material and one Joy JSON covering every theme. */
export function muiOutputs(json) {
  const material = {};
  const joy = {};
  for (const [name, theme] of Object.entries(json.themes)) {
    material[name] = {};
    for (const mode of Object.keys(theme.modes)) material[name][mode] = materialTheme(json.scales, theme, mode);
    joy[name] = joyTheme(json.scales, theme);
  }
  return {
    'dist/mui/material.json': JSON.stringify(material, null, 2) + '\n',
    'dist/mui/joy.json': JSON.stringify(joy, null, 2) + '\n',
  };
}
