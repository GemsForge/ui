# Tokens

Five layers. Products use only the semantic names (layer 4) and the scales (layer 3).

1. **Brand kit** (`tokens/brand.json`): layer 1, from the GemsForge brand kit (BRAND.md): `brand-forest #365e3c`, `brand-green-black #1f2a22`, `brand-off-white #f4f4f2`. Emitted as `--brand-*` with the GemsForge theme. Read-only: the GemsForge theme references it as `{brand.forest}`; no theme repeats or redefines these values, and only the brand theme may reference them. The build fails otherwise.
2. **Palettes** (`tokens/palettes.json`): primitive colour ramps that themes reference as `{palette.grey.50}`. Not emitted as CSS: products never use them directly.
3. **Scales** (`tokens/scales.json`): type, space, radius, shadow, motion, focus, layout and breakpoints. The same in every theme.
4. **Semantic colours** (`tokens/contract.json`): what a colour is *for* (`--surface`, `--ink`, `--accent`, `--focus`). Every theme defines all of them.
5. **Themes** (`tokens/themes/*.json`): the values. `gemsforge` is the GemsForge brand theme and `wireframe` the grey theme for wireframes; both have light and dark. The product themes (`devwiki` and the six Prism Garden themes) and the client themes map the same semantic names and never redefine the brand.

## Theme slots

`tokens/slots.json` lists every theme name a product or client may add:

| Kind | Family | Themes |
|---|---|---|
| `product` | Prism Garden (Aura Logbook) | `aurora`, `earth`, `ocean`, `sunset`, `amethyst`, `midnight` (light and dark) |
| `client` | Tax client platform | `espresso`, `ivory`, `onyx` |

Adding one is a single new file in `tokens/themes/` with `"kind": "product"` or `"client"` and a slotted name; brand, palettes, scales and the contract stay untouched. A theme outside its slots fails the build. A new family starts by adding its slot here.

## Fonts

Brand kit fonts for everyone: `--font-serif` (Georgia) for display, `--font-sans` (the Avenir Next stack) for interface text, `--font-mono` for code. Headings use `--font-heading` when a theme sets it and otherwise inherit the body font, so a product's own body font still reaches its headings. A product theme may override **only** its heading font:

```json
{ "name": "aurora", "kind": "product", "fonts": { "heading": "'Cormorant Garamond', Georgia, serif" }, "modes": { … } }
```

Any other key in `fonts` fails the build.

## Switching theme and mode

| Attribute | Effect |
|---|---|
| none | GemsForge brand; dark when the OS prefers dark |
| `data-theme="espresso"` (any element) | That theme for the element and its children |
| `data-mode="light"` / `data-mode="dark"` | Forces a mode, overriding the OS preference |

A theme with no dark mode (the client themes today) stays light. Each theme block sets `color-scheme`, so native controls and scrollbars match. `--text` is kept as an alias of `--ink` for existing code.

## Colour

| Token | Use |
|---|---|
| `--bg`, `--surface`, `--surface-2` | Page, cards and inputs, alternate sections |
| `--line`, `--line-strong` | Decorative dividers and card borders |
| `--control-line` | Borders of inputs and secondary buttons (3:1) |
| `--ink`, `--heading`, `--muted` | Body text, headings, secondary text (4.5:1 on every surface) |
| `--accent`, `--accent-hover`, `--on-accent` | Primary fills and the text on them |
| `--accent-text` | Accent as text and links |
| `--tint`, `--tint-line` | Selected and active states |
| `--dark`, `--dark-hover`, `--on-dark`, `--on-dark-muted` | Inverse blocks: featured cards, footers |
| `--focus`, `--focus-on-dark` | Focus rings (3:1) |
| `--danger`, `--ok`, `--warn`, `--info` and their `-bg` | Status text and message backgrounds |

Every value and ratio is in [contrast.md](contrast.md).

## Content and code colours

**Source:** `tokens/content.json` (#157). Apps save a colour's **name**, never its hex; the theme decides what the name looks like.

| Token | Use |
|---|---|
| `--text-<name>` | Coloured text and tag labels |
| `--highlight-<name>` | Background behind body text, tags and property options |
| `--code-bg`, `--code-text` | Code block background and plain code |
| `--code-comment`, `--code-keyword`, `--code-string`, `--code-number`, `--code-function`, `--code-type`, `--code-punctuation` | Syntax colours |
| `--code-added`, `--code-removed` | Added and removed lines in a diff |

**Names:** `mint`, `gold`, `blue`, `green`, `purple`, `orange`, `red`, `gray`, the eight that Gem Life saves for property options (GemsForgeAPI `TableColumnColor`).

**Contrast:** 4.5:1 for each `--text-<name>` on `--bg`, `--surface`, `--surface-2` and its own highlight, `--ink` on every highlight, and every code colour on `--code-bg`. The build fails, naming the pair, when one misses.

**Themes:** every theme mode gets the defaults in `content.json` (light-only themes get light). A theme overrides one by setting the same key in its own mode, and the build checks the override too:

```json
"dark": { "bg": "#0C2233", …, "text-mint": "#8fe6d0", "code-bg": "#0a1c2a" }
```

**Outputs:** `tokens.css` and `themes/*.css` (`--text-mint`), `tokens.json` and DTCG (`text-mint`), Tamagui themes (`textMint`, `codeBg`). The MUI palettes don't map them; MUI apps read the CSS variables.

**Example:** a property option saved as `{ "color": "gold" }` renders as `color: var(--text-gold); background: var(--highlight-gold)`.

## Scales

| Group | Tokens |
|---|---|
| Font | `--font-sans` (Avenir Next, Figtree fallback), `--font-serif` (Georgia, display only), `--font-mono`; `--font-heading` only when a theme overrides it. Platforms, licences and setup: [fonts.md](fonts.md) |
| Size | `--fs-meta` 12 · `--fs-caption` 13 · `--fs-small` 13 · `--fs-body` 14 · `--fs-lead` 15 · `--fs-card-title`/`--fs-h3` 16 · `--fs-h2` 20 · `--fs-h1` 24–30; admin: `--fs-page` 24, `--fs-section` 14. Larger: [Sizes](#sizes) |
| Weight, leading | `--fw-body` 400 · `--fw-title` 600 · `--fw-strong` 700; `--lh-tight` 1.08 · `--lh-title` 1.25 · `--lh-body` 1.5 |
| Space | `--space-1` 4 · 8 · 12 · 16 · 16 · 20 · 24 · 32 · 40 · `--space-10` 56 |
| Shape | `--r-ctl` 6 · `--r-card` 16 · `--r-panel` 22 · `--r-pill` |
| Depth | `--sh-1` resting · `--sh-2` hover · `--sh-3` floating panels |
| Motion | `--dur-fast` 120ms · `--dur-base` 200ms · `--ease-standard` |
| Access | `--focus-width` 3px · `--focus-offset` 3px · `--target-min` 36px, or `--target-touch` 44px on touch screens and below 600px |
| Prism (decorative) | `--prism-orchid`, `--prism-tide`, `--prism-leaf`, `--prism-sun`, `--prism-rose`. These are for the PrismMark and thin GemsForge accents only (G1); never for text, fills behind text or status |
| Layout | `--layout-wrap` 1180px · `--layout-measure` 68ch · `--layout-side` 240px (sidebar) · `--layout-narrow` 440px (auth and first-run column) |
| Breakpoints | `--bp-sm` 600px · `--bp-md` 900px · `--bp-lg` 1200px, for scripts and tools (CSS media and container queries can't read custom properties) |
| Effect | Depth (`--sh-1` to `--sh-3`) and motion are the v0 effect tokens; gem effects such as shimmer arrive with their components (#8) |

## Sizes

**Default:** sized for a screen someone works in, so it fits a laptop window (owner, 1 Jan 2027, #289). Until then the default was the large size below.

**Large, for a marketing, client or long reading page:** set the attribute on `<html>`. Components and your own CSS follow, because both read the same tokens.

```html
<html lang="en" data-theme="gemsforge" data-size="large">
```

| Token | Default | `large` |
|---|---|---|
| `--fs-body` · `--fs-small` | 14 · 13 | 17 · 15 |
| `--fs-h1` · `--fs-page` | 24–30 · 24 | 44–76 · 28 |
| `--fs-h2` · `--fs-h3`, `--fs-card-title` | 20 · 16 | 28–42 · 20 |
| `--fs-lead` · `--fs-section` | 15 · 14 | 19 · 17 |
| `--lh-body` | 1.5 | 1.6 |
| `--space-5` to `--space-10` | 16 · 20 · 24 · 32 · 40 · 56 | 20 · 24 · 32 · 48 · 64 · 104 |
| `--target-min` | 36 with a mouse; 44 on a touch screen or below 600px | 44 |

**Updating an app from 0.11 or earlier:** its text, spacing and controls get smaller. To keep the old look, set `data-size="large"`. In `AppShell`, `main` now scrolls instead of the window ([layouts.md](../../ui/docs/layouts.md#the-page-stays-still)).

**Smaller still, `gf-compact`:** one dense part or a project notebook, read on a desktop. It goes on an element inside the page, not on `<html>`.

**MUI and Tamagui:** the MUI themes use the default. The Tamagui adapter, for phone apps, keeps the large size.

**In your own CSS:** use the tokens instead of fixed pixels: `font-size: var(--fs-body)`, `gap: var(--space-5)`, `min-height: var(--target-min)`. Fixed pixels ignore the size.

**Adding a size:** add a group to `tokens/sizes.json`. It may only override tokens that exist in `scales.json`, and controls stay at 24px or more, or the build fails.

## Where the values come from

| Source | Taken |
|---|---|
| GemsForge brand kit (email signature) | Forest `#365e3c`, ink `#1f2a22`, sage `#5f6b66`, paper `#f4f4f2`; Avenir Next text, Georgia display |
| GemsForge-LLC/tax-client-platform `public/styles.css` | Espresso, Ivory and Onyx site colours, type sizes, radii, shadows, focus ring |
| tax-client-platform `admin/styles/admin.css`, `typography.css` | `--line-strong`, `--tint`, status colours, admin type sizes |

### Decisions

| Area | Decision | Decided |
|---|---|---|
| Brand light colours, fonts | From the GemsForge brand kit (email signature) | Existing brand |
| Client theme colours | From the shipped tax client site | Existing site |
| GemsForge dark mode | The values in `tokens/themes/gemsforge.json` (`dark`) | Owner confirmed, 7 Dec 2026 |
| Control borders and focus rings | `--control-line`, `--focus`, `--focus-on-dark` as set in every theme | Owner confirmed, 7 Dec 2026 |
| Status colours | `--warn`, `--info` and their backgrounds | Owner confirmed, 7 Dec 2026 |
| Brand neutrals | GemsForge `--surface-2`, `--line`, `--tint`, `--on-dark-muted` | Owner confirmed, 7 Dec 2026 |
| Space | The 4px-based `--space-1` to `--space-10` scale | Owner confirmed, 7 Dec 2026 |
| Layer 1 | The three brand kit colours in `tokens/brand.json` | Owner direction, 7 Dec 2026 (UI library milestone, PR 77) |
| Wireframe theme, grey palette | Values in `tokens/themes/wireframe.json` and `tokens/palettes.json` | **Proposed** (#3) |
| devwiki theme | P1 colours and the Bricolage Grotesque heading font, from the devwiki brief (GemsForge/dev-wiki-api `design/DESIGN-BRIEF.md`). The rest of `tokens/themes/devwiki.json` (line-strong, control-line, hovers, tint-line, dark-mode accent text, focus, status) | Owner decided in the devwiki brief; the rest **Proposed** (#18) |
| Prism Garden themes | Page, surface, text, border, control, primary, focus and danger colours from Aura's shipped themes (GemsForge/aura-logbook-api `aura-ui/src/theme/interfaceThemes.ts`); Cormorant Garamond headings from Aura's brief (`docs/ux/AURA-DESIGN-BRIEF.md`). The rest (line-strong, accent-hover, tint, tint-line, inverse block fills, danger-bg, ok, warn, info) is derived | Existing Aura themes; the rest **Proposed** (#175) |
| Content and code colours | The defaults in `tokens/content.json` | Owner approved from the light and dark preview, 23 Dec 2026 (chat; recorded on PR #182) |
| Breakpoints | `--bp-*` (600, 900, 1200px); layout templates (#10) must use these | **Proposed** (#3) |

Change any of these only through the `design-brief` skill, and record the new decision here.
