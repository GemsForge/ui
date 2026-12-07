# Tokens

Three layers. Products use only the semantic names.

1. **Scales** (`tokens/scales.json`): type, space, radius, shadow, motion, focus and layout. The same in every theme.
2. **Semantic colours** (`tokens/contract.json`): what a colour is *for* (`--surface`, `--ink`, `--accent`, `--focus`). Every theme defines all of them.
3. **Themes** (`tokens/themes/*.json`): the values. `gemsforge` is the GemsForge brand layer. Client and product themes map the same semantic names and never redefine the brand.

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

## Scales

| Group | Tokens |
|---|---|
| Font | `--font-sans` (Avenir Next, Figtree fallback), `--font-serif` (Georgia, display only), `--font-mono` |
| Size | `--fs-meta` 12 · `--fs-caption` 13 · `--fs-small` 15 · `--fs-body` 17 · `--fs-lead` 19 · `--fs-card-title`/`--fs-h3` 20 · `--fs-h2` 28–42 · `--fs-h1` 44–76; admin: `--fs-page` 28, `--fs-section` 17 |
| Weight, leading | `--fw-body` 400 · `--fw-title` 600 · `--fw-strong` 700; `--lh-tight` 1.08 · `--lh-title` 1.25 · `--lh-body` 1.6 |
| Space | `--space-1` 4 · 8 · 12 · 16 · 20 · 24 · 32 · 48 · 64 · `--space-10` 104 |
| Shape | `--r-ctl` 10 · `--r-card` 16 · `--r-panel` 22 · `--r-pill` |
| Depth | `--sh-1` resting · `--sh-2` hover · `--sh-3` floating panels |
| Motion | `--dur-fast` 120ms · `--dur-base` 200ms · `--ease-standard` |
| Access | `--focus-width` 3px · `--focus-offset` 3px · `--target-min` 44px |
| Layout | `--layout-wrap` 1180px · `--layout-measure` 68ch · `--layout-side` 240px |

## Where the values come from

| Source | Taken |
|---|---|
| GemsForge brand kit (email signature) | Forest `#365e3c`, ink `#1f2a22`, sage `#5f6b66`, paper `#f4f4f2`; Avenir Next text, Georgia display |
| GemsForge-LLC/tax-client-platform `public/styles.css` | Espresso, Ivory and Onyx site colours, type sizes, radii, shadows, focus ring |
| tax-client-platform `admin/styles/admin.css`, `typography.css` | `--line-strong`, `--tint`, status colours, admin type sizes |

### Decided vs proposed

The brand light colours and fonts come from the existing brand kit, and the client theme colours from the shipped tax site. Everything new is **proposed** until the owner picks it through the `design-brief` skill:

- the whole GemsForge dark mode;
- `--control-line`, `--focus`, `--focus-on-dark` and `--warn`/`--info` values in every theme;
- the GemsForge `--surface-2`, `--line`, `--tint` and `--on-dark-muted` values;
- the 4px space scale (the existing code used ad hoc values).
