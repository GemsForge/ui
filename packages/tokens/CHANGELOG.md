# @gemsforge/tokens

## 0.12.0

### Minor Changes

- 324040f: **The default size is smaller (#289).** Text is 14px, page titles 24 to 30px, spacing is tighter, and controls are 36px with a mouse and 44px on touch screens and below 600px. From 900px, `AppShell` fills the window: the header stays in view, and the navigation and `main` scroll inside themselves, so a router must reset `main` instead of the window.

  To keep the earlier sizes, for a marketing or long reading page, set `data-size="large"` on `<html>`. The MUI themes follow the new default; the Tamagui adapter for phone apps is unchanged. New token: `--target-touch` (44px).

- 2ea3126: Add `Workspace`, `EditSurface` and `EditableText`: a utility page with a section menu beside the chosen section, whose words people click and change in place (issue 292).

## 0.11.0

### Minor Changes

- 1a16169: New `IconButton` component (#239): one icon, a required name, and a tooltip that shows that name on hover and keyboard focus. It comes with a border or without one (`variant="quiet"`), and is styled by the new `.gf-icon-btn` and `.gf-tip`. The messenger now uses it in place of its own; its tooltip stays open while the pointer is on it.

## 0.10.0

### Minor Changes

- 87a4edb: New `SegmentedToggle` component (#227): two to four exclusive choices side by side, in a named group with `aria-pressed` on each button. `ModeSwitch` now renders it, with the same markup as before. `.gf-segmented` buttons get a 44px click area (they still look 36px high), and wrapped rows sit 8px apart instead of 2px so those areas don't overlap. The chosen option now also shows in forced colours (Windows contrast themes).

## 0.9.0

### Minor Changes

- 7d014f6: New `Breadcrumb` component (#189): the trail from the top level to the current page, in a named navigation landmark with an ordered list. The last item is marked with `aria-current="page"` and is never a link, links have 44px targets, and a long trail wraps on a phone. `renderLink` draws the links with a client router. `components.css` adds the `.gf-breadcrumb` rules.

## 0.8.0

### Minor Changes

- 8975394: AppShell fits an app with many sections (#130): grouped navigation (the sections variant) with a menu drawer below 900px instead of the tab bar, a sticky top bar whose page-actions slot pages fill with the new `AppShellActions`, and a full-screen mode that hides and restores the navigation by button or Esc. `components.css` adds the `.gf-shell--sections`, `.gf-shell--full` and drawer rules. Apps with five or fewer flat destinations render as before.
- 9cdbc7c: Content, highlight and code colours (#157): `--text-<name>` and `--highlight-<name>` for mint, gold, blue, green, purple, orange, red and gray, and `--code-*` colours for code blocks. Every theme gets light and dark defaults from `tokens/content.json` and may override any of them; the build checks them at 4.5:1. They are in `tokens.css`, `themes/*.css`, `tokens.json`, the DTCG file, the Tamagui themes (`textMint`, `codeBg`, …) and the catalog. The Tamagui GemsForge sub-themes now carry them too.
- cef4ac9: Prism Garden themes for Aura Logbook (#175): `aurora`, `earth`, `ocean`, `sunset`, `amethyst` and `midnight`, each light and dark, with Cormorant Garamond headings. They are in `tokens.css`, `tokens.json`, `themes/<name>.css`, the MUI and Tamagui adapters and the brand exports. Load the heading font in the app; without it, headings fall back to Georgia.

## 0.7.0

### Minor Changes

- cf38fd9: In GemsForge dark mode, the forest band, featured cards and inverse areas (`.gf-inverse`) now have a 4px `--accent` line along the top, so they stand out from the page. Colours, light mode and the other themes don't change.
- 73d308d: Squarer control corners (#65): `--r-ctl` is 6px (was 10px) in every theme, client themes included, so buttons, fields and other controls match the precise mood. The MUI `shape.borderRadius` and the Tamagui `ctl` and `gfCtl` radii follow. Card, panel and pill corners are unchanged. To keep the old corner, set `--r-ctl: 10px` on your theme's element.

## 0.6.0

### Minor Changes

- cfdaf47: Add `Checklist` (#158, `.gf-checklist`): numbered rows with a status word kept right of a wrapping title, on a native `details`/`summary` that folds to "N of N steps done · Show the steps" once every row is done and opens again when a row is unticked.
- 55041ee: Add the dashboard cards (#151): `MeterCard` (`.gf-meter-card`), `Recap` (`.gf-recap`), `QACard` and `QAGrid` (`.gf-qa-card`, `.gf-qa-grid`) and `Lanes` (`.gf-lanes`), in the `gf-st-*` tones with a word and icon as well as colour, and a compact size (`density="compact"` or `.gf-compact`). Adds the helpers `formatDayFirst` (dates such as "18 Dec 2026") and `safeHref` (only http and https URLs become links).
- 7852a6b: Add the project notebook parts: `StatusTable` (`.gf-status-table`), `SlotTree` (`.gf-slot-tree`) and `Term` (`.gf-term`), plus the `neutral` tone (`.gf-st-neutral`) beside ok, watch and broken (#149).

  Add a compact size: `.gf-compact` on a part or any container (or `density="compact"` on StatusTable, SlotTree, Term, StatusPill, StatTile and StatusCard) steps text down to 14px, keeps slot chips on one line and uses 24px targets (WCAG 2.2 AA) instead of 44px, for dense desktop pages such as a project notebook. Contracts allow a 24px target only for a size named `compact`.

## 0.5.0

### Minor Changes

- 81bc0a4: Add `DayRail` (one day as a planner column) and `StageBoard` (projects by stage with waiting-on-you and stuck tones), with their styles (#131).

## 0.4.0

### Minor Changes

- 0cf8af1: Dashboard kit parts (#120): the rest of the dashboard kit as components, so a page builds a whole dashboard from data. `StatTile` (number tile or large plain number), `StatusPill`, `StatusKey` (also used inside `ProcessMap`), `TimeBadge` (a time, or a countdown to the next run), `WhoTag`, `SectionHeading`, `SectionNav` (sticky jump links with 44px targets), `StatusCard`, `StepList`, `BarList` and `DayTimeline`, plus the helpers `formatClock`, `formatDuration`, `nowIn` and `nextRuns`. `components.css` adds `.gf-stat*`, `.gf-countdown`, `.gf-who`, `.gf-section-heading*`, `.gf-section-nav*`, `.gf-status-card*`, `.gf-steps*`, `.gf-bars*` and `.gf-day*`.
- 5556bfa: Dashboard parts (#98): `ProcessMap` (a data-driven column map of boxes and status lines, with linked path highlighting and a detail panel) and `RenewalCountdown` (a renewal card with status thresholds, "Cancel by" and an optional date field), taken from the "AI Workspace Jobs and Roles" dashboard. Both use the dashboard kit's ok, watch and broken trio. `components.css` adds `.gf-pmap*`, `.gf-renewal*`, `.gf-status-key*`, `.gf-status-pill`, `.gf-time-badge` and the `.gf-st-*` status classes.
- 991835b: Brand exports: ship a vector logo (`dist/brand/gemsforge-logo.svg`, traced, pending the brand owner's approval) with proposed usage rules on the brand sheet, and reconcile the GemHues palette (`tokens/gemhues.json`) against the brand and prism tokens.

### Patch Changes

- 2e82c0e: The forest band (#66): `BannerHeader` takes `variant: 'featured'`, a full-width green-black band for the page title (signature S3; owner-picked layout B4: a new `kicker` with the gem above a large Georgia title, no prism rule, a light button for primary and neutral actions), and `AppShell` takes an optional `banner` that runs it edge to edge beside the navigation. `components.css` adds `.gf-banner--band` and `.gf-shell__banner`. The wireframe starter uses the band as its page header.

## 0.3.0

### Minor Changes

- 5cb76de: Add the `devwiki` product theme (light and dark): P1 "forest at night" colours and Bricolage Grotesque headings from the devwiki design brief. The token catalog offers it.
- 3f5d356: Components (#17): `.gf-focus` styles FocusLayout (one main object, a slim rail beside it from 900px and below it on a phone). Legends and labels inside a featured card or `.gf-inverse` now use `--on-dark`; they were unreadable there (1.18:1 in the Wireframe theme).

### Patch Changes

- 8692359: Add the cross-platform font guide (`docs/fonts.md`): roles, platform map with fallbacks, licences and setup.

## 0.2.0

### Minor Changes

- a6d3385: Add component styles for the @gemsforge/ui base components: button tones (outline, danger, block, pressed, loading spinner), field widths and required marker, quiet card, dialog, and removable tag (24px box with a centred hit area of at least 44px each way, a disabled style, and the `gf-tag-list` utility whose 20px gaps keep neighbouring hit areas apart). The interactive styles also follow React Aria Components' state attributes, which `@gemsforge/ui` renders: `data-pressed` (button press, keyboard included), `data-pending` (loading button, not dimmed), the dialog's `gf-dialog-overlay` backdrop (heavier in dark modes, through `light-dark()`) with `data-entering`/`data-exiting` fade and rise (none under reduced motion), and a danger dialog cap drawn as an inset shadow so it follows the rounded corners, and the tag group (`gf-tag-group`; tags with `data-hovered`, `data-selected` and `data-disabled`; a `gf-tag__remove` button whose hit area covers the tag at 44px or more each way, and `gf-tag--selectable` tags with their own 44px area).
- 6731ad3: Add brand exports generated from the tokens (GemsForge/ui#13) in `dist/brand/`, exported as `@gemsforge/tokens/brand/*`:

  - Canva Brand Kit palettes
  - Google Slides and Office theme colours (`office/*.xml`)
  - a macOS colour-list script for Keynote and Pages
  - a hex and RGB sheet for CapCut (`colors.md`, `colors.csv`)
  - a self-contained brand sheet with the colour skins, gem hues and type

  The vector logo and the GemHues reconciliation are still to do.

- bdceb57: Add form kit styles for `@gemsforge/ui` (GemsForge/ui#9): fieldset and legend (`.gf-fieldset`, `.gf-legend`), the form button row (`.gf-form-actions`), the error summary (`.gf-error-summary`, focusable, with 44px links) and the search form layout (`.gf-search`).
- 9a749ee: Add the decorative `--prism-*` hues and the GemsForge signature styles (prism mark, accent rule, glow card, banner header) in the G1 restrained spa style.
- 00961bd: Brand kit as layer 1 (`--brand-forest`, `--brand-green-black`, `--brand-off-white`), referenced by the GemsForge theme and never redefined. New grey Wireframe theme (light and dark), primitive palettes, breakpoints (`--bp-*`), `--font-heading` (the one font a product theme may override), theme slots for Prism Garden and client themes, and `dist/tokens.dtcg.json` in the DTCG format. Headings use `--font-heading` only when a theme sets it, and otherwise inherit the body font as before.
- 4022945: Add `--layout-narrow` (440px) and the layout styles for `@gemsforge/ui` (GemsForge/ui#10): the app shell (a sidebar from 900px and a bottom tab bar below it), the page header, list and detail, settings, the auth and first-run page, and the step list.
- 5d8ac4b: Generate MUI Material and Joy themes from the tokens (`@gemsforge/tokens/mui/material.json`, `@gemsforge/tokens/mui/joy.json`).
- 792d260: Add the Tamagui adapter, `@gemsforge/tokens/tamagui.json` (GemsForge/ui#14). It holds tokens (space, size, radius), fonts, media, motion, and `light_<theme>` / `dark_<theme>` sub-themes, generated from the tokens like the MUI adapters.

### Patch Changes

- 7d6fd28: Export the WCAG contrast helpers as `@gemsforge/tokens/color` (`parseHex`, `luminance`, `contrast`), used by `@gemsforge/ui` to derive AA-safe accent colours.

## 0.1.0

### Minor Changes

- First release (#20): semantic colour contract, scales, the GemsForge brand theme (light and proposed dark) and the Espresso, Ivory and Onyx client themes; generated `dist/tokens.css`, `dist/themes/<name>.css` and `dist/tokens.json`; framework-free components; catalog; contrast report.
