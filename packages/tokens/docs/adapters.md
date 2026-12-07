# Kit adapters

`npm run build` generates a theme for each UI kit from the same tokens as `tokens.css`, so changing a token updates every adapter on the next build. Adapters are plain JSON: `@gemsforge/tokens` has no dependency on the kits.

| Kit | Import | Shape | Status |
|---|---|---|---|
| MUI Material (v5 and later) | `@gemsforge/tokens/mui/material.json` | `{ [theme]: { light, dark? } }`; each mode is `ThemeOptions` | v0 |
| MUI Joy | `@gemsforge/tokens/mui/joy.json` | `{ [theme]: extendTheme input }`, with `colorSchemes.light` and `.dark` where the theme has dark | v0 |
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
- **Text colour:** `primary.main` is the accent *fill*. Wherever MUI uses `primary` as a text or line colour, the theme uses `--accent-text` instead, because in some themes (the gold client themes) the fill fails contrast as text on the page. This covers text and outlined buttons, icon buttons, links (including plain `<a>` under `CssBaseline`), checked checkboxes and radios, selected tabs, focused input borders and focused input labels.

Spacing is left at MUI's default 8px unit, so existing `theme.spacing()` calls keep their sizes. Use the `--space-*` CSS variables for the GemsForge steps.

## MUI Joy

```js
import { extendTheme, CssVarsProvider } from '@mui/joy';
import joy from '@gemsforge/tokens/mui/joy.json' with { type: 'json' };

const theme = extendTheme(joy.gemsforge);
// <CssVarsProvider theme={theme} defaultMode="system">…</CssVarsProvider>
```

For a light-only theme, pass `defaultMode="light"`: Joy fills the missing dark scheme with its own defaults.

| Joy | Token |
|---|---|
| `primary` | solid `--accent`, hover `--accent-hover`, text on it `--on-accent`; plain, outlined and soft use `--accent-text` on `--tint` / `--tint-line` |
| `neutral` | solid `--ink`, hover `--muted`, text `--bg`; soft `--surface-2`, outlined `--line-strong` |
| `danger`, `success`, `warning` | `--danger`, `--ok`, `--warn` with their `-bg` |
| `text`, `background`, `divider`, `focusVisible` | `--ink`, `--muted`; `--bg`, `--surface`, `--surface-2`; `--line`; `--focus` |
| `fontFamily` | body `--font-sans`, display the theme's heading font or `--font-serif`, code `--font-mono` |
| `radius` | `--r-ctl`, `--r-card`, `--r-panel` |

## Checks

- `test/adapters.test.mjs` checks the following:
  - every theme and mode has an adapter
  - values match the tokens
  - every fill keeps AA text contrast
  - a heading override reaches the adapters
  - a changed token changes every adapter.
- `npm run check` fails when `dist/mui/` is out of date.
