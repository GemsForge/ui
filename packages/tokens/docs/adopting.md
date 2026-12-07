# Adopting the tokens in a product

## Install

Install `@gemsforge/tokens` from GitHub Packages (setup in the [root README](../../../README.md#install)) and import the file below, or copy the file the product needs into the product's `design/tokens.css` (the contract location in every AGENTS.md), and `components/components.css` if it uses the components:

| Product | File |
|---|---|
| GemsForge's own sites and tools | `dist/tokens.css` (brand default, light and dark, plus every theme) |
| A client site | `dist/themes/<client-theme>.css` only. Never ship the GemsForge brand on a client site |

Then use semantic tokens (`var(--surface)`, `var(--ink)`, `var(--accent)`) instead of hex values. Product-only tokens (a hero gradient, a footer colour) belong in the product's own CSS and should be built from semantic tokens where possible.

## A new client theme

Copy `tokens/themes/espresso.json`, rename it, set `"kind": "client"`, change the values, then `npm run build`. The build tells you which pairs fail contrast. Add a `dark` mode only if the client wants one.

## Mapping from the tax client platform

GemsForge-LLC/tax-client-platform already uses most of these names, so migrating it is mostly deleting its own theme blocks:

| tax-client-platform | @gemsforge/tokens |
|---|---|
| `--text` | `--ink` (`--text` still works as an alias) |
| `--bg`, `--surface`, `--surface-2`, `--line`, `--line-strong`, `--heading`, `--muted` | same names |
| `--accent`, `--accent-hover`, `--accent-text`, `--on-accent`, `--tint`, `--tint-line` | same names |
| `--dark`, `--dark-hover`, `--on-dark`, `--on-dark-muted` | same names |
| `--danger`, `--ok` | same names, plus `--danger-bg`, `--ok-bg`, `--warn`, `--info` |
| `--r-ctl`, `--r-card`, `--r-panel`, `--sh-1..3` | same names (admin `--r-card` was 12px; the site's 16px is the token) |
| `--sans` / `--font` | `--font-sans` |
| `--fs-page`, `--fs-section`, `--fw-title`, `--lh-title` | same names |
| `--ring` (box-shadow) | `outline: var(--focus-width) solid var(--focus)` |
| `--hero-*`, `--footer-*`, `--chrome-*`, `--logo-*`, `--st-*` | stay in the product: site-specific |
| site inputs bordered with `--line` (about 1.3:1 on white) | `--control-line` (3:1, WCAG 1.4.11) |

That migration is a separate story in the tax platform repository.
