# Kit adapters

`npm run build` generates a theme for each UI kit from the same tokens as `tokens.css`, so changing a token updates every adapter on the next build. Adapters are plain JSON: `@gemsforge/tokens` has no dependency on the kits.

| Kit | Import | Shape | Status |
|---|---|---|---|
| MUI Material (v5 and later) | `@gemsforge/tokens/mui/material.json` | `{ [theme]: { light, dark? } }`; each mode is `ThemeOptions` | v0 |
| MUI Joy | `@gemsforge/tokens/mui/joy.json` | `{ [theme]: extendTheme input }`, with `colorSchemes.light` and `.dark` (light-only themes repeat light as dark) | v0 |
| Tailwind 4 `@theme`, React Native, Tamagui, Aura's database seed | — | — | Later (story #6) |

## MUI Material

```js
import { createTheme, ThemeProvider, CssBaseline } from '@mui/material';
import material from '@gemsforge/tokens/mui/material.json' with { type: 'json' };

const theme = createTheme(material.gemsforge[mode]); // mode: 'light' or 'dark'
// <ThemeProvider theme={theme}><CssBaseline />…</ThemeProvider>
```

Light-only themes (the client themes) have no `dark` key; use `light` whatever the OS asks for, as the theme system does.

What the theme sets:

| MUI | Token |
|---|---|
| `palette.primary` | `main` `--accent`, `dark` `--accent-hover`, `contrastText` `--on-accent` |
| `palette.secondary` | `main` `--ink`, `dark` `--muted`, `contrastText` `--bg` (a neutral fill that is AA in every mode) |
| `palette.error`, `warning`, `info`, `success` | `--danger`, `--warn`, `--info`, `--ok`; `contrastText` is whichever of white, `--ink` or `--bg` reads best |
| `palette.text`, `background`, `divider` | `--ink`, `--muted`; `--bg`, `--surface`; `--line` |
| `typography` | `--font-sans` body; `--fs-*`, `--fw-*`, `--lh-*`, tracking; h1 to h4 use the theme's heading font when it has one |
| `shape.borderRadius` | `--r-ctl` (10) |
| `breakpoints` | `--bp-*` (600, 900, 1200; MUI's own values) |
| `transitions` | `--dur-fast`, `--dur-base`, `--ease-standard` |

Component overrides:
- **Focus:** keyboard focus draws the `--focus` ring (`--focus-width`, `--focus-offset`) on every `ButtonBase`.
- **Button height:** buttons are at least `--target-min` (44px) tall.
- **Radii:** cards use `--r-card` and dialogs `--r-panel`.
- **Input borders:** outlined inputs rest on `--control-line` (3:1 against `--bg` and `--surface`). MUI's hover, focus, error and disabled borders still apply.
- **Text and indicator colour:** `primary.main` is the accent *fill*. Wherever MUI uses `primary` as a text, line or indicator colour, the theme uses `--accent-text` instead, because in some themes (the gold client themes) the fill fails contrast on the page (below 3:1). This covers text and outlined buttons, icon buttons, links (including plain `<a>` under `CssBaseline`), checked and indeterminate checkboxes, checked radios, checked switches (thumb and track), selected tabs and the tab indicator, focused input borders, `Input` and `FilledInput` focus underlines, focused labels, sliders, and linear and circular progress (the linear track uses `--tint`).
- **Scope:** each of these overrides applies only to `color="primary"` (the default; `textColor` / `indicatorColor` for tabs), and focused-input rules exclude `.Mui-error`. So `error`, `secondary` and status colours, and `<TextField error>`, keep MUI's own colours.

Spacing is left at MUI's default 8px unit, so existing `theme.spacing()` calls keep their sizes. Use the `--space-*` CSS variables for the GemsForge steps.

## MUI Joy

```js
import { extendTheme, CssVarsProvider } from '@mui/joy';
import joy from '@gemsforge/tokens/mui/joy.json' with { type: 'json' };

const theme = extendTheme(joy.gemsforge);
// <CssVarsProvider theme={theme} defaultMode="system">…</CssVarsProvider>
```

Every theme has `colorSchemes.light` and `colorSchemes.dark`. A light-only theme (the client themes) repeats its light palette as `dark`, so it stays light whatever mode Joy is in.

Each colour sets every key Joy reads (solid, plain, outlined and soft states including hover, active and disabled, the `50` to `900` scale and the `mainChannel`, `lightChannel` and `darkChannel`), so nothing falls back to Joy's default blue and grey.

| Joy | Token |
|---|---|
| `primary` | solid `--accent`, hover `--accent-hover`, pressed one step further from `--on-accent`, text on it `--on-accent`; plain, outlined and soft text `--accent-text` on `--tint`, stepping towards `--tint-line` when hovered or pressed; outlined border `--accent-text` |
| `neutral` | solid `--ink`, hover `--muted`, text `--bg`; soft `--surface-2` / `--line`; outlined border `--control-line` (3:1) |
| `danger`, `success`, `warning` | solid `--danger`, `--ok`, `--warn`, with hover and pressed fills stepped away from the text on them; soft on their `-bg`; outlined border the colour itself |
| scale `50`–`900` | `500` is the colour's text colour (`--accent-text`, `--muted`, or the status colour), which Joy uses for input focus highlights and helper text; other steps mix towards the mode's lightest and darkest colours |
| disabled | text `--muted` mixed halfway to `--surface`; borders and solid fills `--line`; soft fill `--surface-2` |
| `text` | `--ink`; secondary, tertiary and icon `--muted` |
| `background` | body `--bg`; surface and popup `--surface`; level1 `--surface-2`, level2 `--line`, level3 `--line-strong`; tooltip `--dark`; backdrop `--ink` at 25% |
| `divider`, `focusVisible` | `--line`; `--focus` |
| `fontFamily` | body `--font-sans`, display the theme's heading font or `--font-serif`, code `--font-mono` |
| `radius` | `--r-ctl`, `--r-card`, `--r-panel` |

## Checks

- `test/adapters.test.mjs` checks the following:
  - every theme and mode has an adapter
  - values match the tokens
  - every fill keeps AA text contrast, including Joy hover, pressed and soft states
  - Material accent overrides are scoped to `color="primary"` and never replace the error colour
  - Material indicators use `--accent-text`
  - Joy palettes set every key, with outlined borders at 3:1 or more
  - a heading override reaches the adapters
  - a changed token changes every adapter.
- `npm run check` fails when `dist/mui/` is out of date.
