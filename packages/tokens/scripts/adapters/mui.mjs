// MUI adapters: Material UI theme options and a Joy UI theme, generated from the resolved tokens.
// Plain JSON, so @gemsforge/tokens needs no MUI dependency. Consumers pass the objects to
// createTheme (@mui/material) or extendTheme (@mui/joy).
import { contrast } from '../color.mjs';

const px = (v) => Number.parseFloat(v);
const ms = (v) => Number.parseFloat(v);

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
        styleOverrides: { root: { minHeight: px(scales.target.min) } },
        // primary.main is the accent *fill*; text and outlines use --accent-text, which is AA on every surface.
        variants: [
          { props: { variant: 'text', color: 'primary' }, style: { color: text } },
          { props: { variant: 'outlined', color: 'primary' }, style: { color: text, borderColor: text } },
        ],
      },
      MuiIconButton: { variants: [{ props: { color: 'primary' }, style: { color: text } }] },
      MuiCssBaseline: { styleOverrides: { a: { color: text } } },
      MuiLink: { styleOverrides: { root: { color: text, textDecorationColor: text } } },
      MuiCheckbox: { styleOverrides: { root: { '&.Mui-checked': { color: text } } } },
      MuiRadio: { styleOverrides: { root: { '&.Mui-checked': { color: text } } } },
      MuiTab: { styleOverrides: { root: { '&.Mui-selected': { color: text } } } },
      MuiOutlinedInput: { styleOverrides: { root: { '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: text } } } },
      MuiInputLabel: { styleOverrides: { root: { '&.Mui-focused': { color: text } } } },
      MuiCard: { styleOverrides: { root: { borderRadius: px(scales.r.card) } } },
      MuiDialog: { styleOverrides: { paper: { borderRadius: px(scales.r.panel) } } },
    },
  };
}

function joyColor(fill, hover, on, text, tint, tintLine) {
  return {
    solidBg: fill, solidHoverBg: hover, solidActiveBg: hover, solidColor: on,
    plainColor: text, plainHoverBg: tint,
    outlinedColor: text, outlinedBorder: tintLine, outlinedHoverBg: tint,
    softColor: text, softBg: tint, softHoverBg: tintLine,
  };
}

function joyPalette(mode) {
  const status = (key) => joyColor(mode[key], mode[key], onFill(mode[key], mode), mode[key], mode[`${key}-bg`], mode[`${key}-bg`]);
  return {
    primary: joyColor(mode.accent, mode['accent-hover'], mode['on-accent'], mode['accent-text'], mode.tint, mode['tint-line']),
    neutral: joyColor(mode.ink, mode.muted, mode.bg, mode.ink, mode['surface-2'], mode['line-strong']),
    danger: status('danger'),
    success: status('ok'),
    warning: status('warn'),
    text: { primary: mode.ink, secondary: mode.muted, tertiary: mode.muted },
    background: { body: mode.bg, surface: mode.surface, level1: mode['surface-2'], popup: mode.surface },
    divider: mode.line,
    focusVisible: mode.focus,
  };
}

/** Joy UI theme input for one theme, both modes: `extendTheme(joy[theme])`. */
export function joyTheme(scales, theme) {
  const colorSchemes = {};
  for (const [name, mode] of Object.entries(theme.modes)) colorSchemes[name] = { palette: joyPalette(mode) };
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
