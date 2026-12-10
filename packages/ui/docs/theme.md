# Theme system

`@gemsforge/ui/theme` (GemsForge/ui#4) lets people pick a theme and a colour mode (light, dark or system) and keeps every component in step. It only sets `data-theme` and `data-mode` on `<html>`; the colours come from `@gemsforge/tokens` CSS, so static pages and React share one mechanism.

## Set up (React)

```jsx
import tokens from '@gemsforge/tokens/tokens.json' with { type: 'json' };
import '@gemsforge/tokens/tokens.css';
import '@gemsforge/tokens/components.css';
import { ThemeProvider, ThemeScript, ThemeSelect, ModeSwitch, themesFromTokens } from '@gemsforge/ui/theme';

const themes = themesFromTokens(tokens); // or a subset: a client site lists only its own theme

// In the document <head>, before the stylesheets (Next.js: app/layout; Vite: index.html via renderToString):
<ThemeScript themes={themes} />

// Around the app:
<ThemeProvider themes={themes}>
  <ThemeSelect />   {/* labelled <select> of the themes */}
  <ModeSwitch />    {/* Light / Dark / System buttons with aria-pressed */}
  <App />
</ThemeProvider>
```

`useTheme()` returns `{ theme, mode, resolvedMode, hasDark, themes, setTheme, setMode }`. `resolvedMode` is what the page shows: the forced mode, or the OS preference in system mode, and always `light` for a theme without a dark mode.

## No flash of the wrong theme

`ThemeScript` (or `themeScript()` for a plain HTML page) is a small inline script that reads the saved choice from `localStorage` (`gf-theme` by default) and sets `data-theme` and `data-mode` before the page paints. In system mode it leaves `data-mode` off, so the CSS `prefers-color-scheme` rules decide. The provider renders the defaults on the server and reads the saved choice right after mount, so hydration never mismatches; the page colours are already right because the script ran first. Until hydration, the mode buttons show the default as pressed. Only a user's own choice (`setTheme`, `setMode`, the mode switch or the selector) is saved; the defaults are never written, so a user who has not chosen follows the app's defaults even if they change later.

With a Content Security Policy, pass the request's nonce: `<ThemeScript nonce={nonce} />`. Every value in the script is JSON-encoded and `<` is escaped.

## Per-user accent colours

```js
import { deriveAccentTokens, applyAccent } from '@gemsforge/ui/theme';

const accent = deriveAccentTokens(userColour, { surfaces: [bg, surface, surface2], mode: 'light' });
applyAccent(document.documentElement, accent); // applyAccent(el, null) removes it
```

It returns `accent`, `accent-hover`, `accent-text`, `on-accent` and `focus`, moving only the lightness of the colour the user picked until text on the accent reaches 4.5:1, `accent-text` reaches 4.5:1 on every surface you pass, and `focus` reaches 3:1. The colour must be opaque (`#rgb`, `#rrggbb`, or `#rrggbbff`): a translucent colour throws, because contrast can only be measured on opaque colours. Pass the current theme's surfaces for the current mode (from `@gemsforge/tokens/tokens.json`), and derive again when the theme or mode changes. This is the library version of the idea behind Aura's `deriveAuraTokens`; it was written from the requirement, not copied from Aura.

## Not in v0

- Prism Garden themes (Aurora, Earth, Ocean, Sunset, Amethyst, Midnight): the provider and selector pick them up as soon as their token files exist (theme slots, #3).
- An illustrated banner asset per theme.
