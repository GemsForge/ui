# @gemsforge/ui

## 0.10.0

### Minor Changes

- 324040f: **The default size is smaller (#289).** Text is 14px, page titles 24 to 30px, spacing is tighter, and controls are 36px with a mouse and 44px on touch screens and below 600px. From 900px, `AppShell` fills the window: the header stays in view, and the navigation and `main` scroll inside themselves, so a router must reset `main` instead of the window.

  To keep the earlier sizes, for a marketing or long reading page, set `data-size="large"` on `<html>`. The MUI themes follow the new default; the Tamagui adapter for phone apps is unchanged. New token: `--target-touch` (44px).

- 2ea3126: Add `Workspace`, `EditSurface` and `EditableText`: a utility page with a section menu beside the chosen section, whose words people click and change in place (issue 292).

### Patch Changes

- Updated dependencies [324040f]
- Updated dependencies [2ea3126]
  - @gemsforge/tokens@0.12.0

## 0.9.0

### Minor Changes

- 1a16169: New `IconButton` component (#239): one icon, a required name, and a tooltip that shows that name on hover and keyboard focus. It comes with a border or without one (`variant="quiet"`), and is styled by the new `.gf-icon-btn` and `.gf-tip`. The messenger now uses it in place of its own; its tooltip stays open while the pointer is on it.

### Patch Changes

- d0b605c: A loading `Button` that leaves the page no longer leaves a hidden announcement without a name behind for 7 seconds (#245).
- Updated dependencies [1a16169]
  - @gemsforge/tokens@0.11.0

## 0.8.0

### Minor Changes

- 87a4edb: New `SegmentedToggle` component (#227): two to four exclusive choices side by side, in a named group with `aria-pressed` on each button. `ModeSwitch` now renders it, with the same markup as before. `.gf-segmented` buttons get a 44px click area (they still look 36px high), and wrapped rows sit 8px apart instead of 2px so those areas don't overlap. The chosen option now also shows in forced colours (Windows contrast themes).

### Patch Changes

- Updated dependencies [87a4edb]
  - @gemsforge/tokens@0.10.0

## 0.7.0

### Minor Changes

- 7d014f6: New `Breadcrumb` component (#189): the trail from the top level to the current page, in a named navigation landmark with an ordered list. The last item is marked with `aria-current="page"` and is never a link, links have 44px targets, and a long trail wraps on a phone. `renderLink` draws the links with a client router. `components.css` adds the `.gf-breadcrumb` rules.
- df83414: `SettingsLayout` has a contract (#186), exported as `@gemsforge/ui/contracts/SettingsLayout.contract.json`: its props, regions, navigation landmark, `aria-current`, keyboard and accessibility checklist items. The component itself is unchanged.

### Patch Changes

- Updated dependencies [7d014f6]
  - @gemsforge/tokens@0.9.0

## 0.6.0

### Minor Changes

- 8975394: AppShell fits an app with many sections (#130): grouped navigation (the sections variant) with a menu drawer below 900px instead of the tab bar, a sticky top bar whose page-actions slot pages fill with the new `AppShellActions`, and a full-screen mode that hides and restores the navigation by button or Esc. `components.css` adds the `.gf-shell--sections`, `.gf-shell--full` and drawer rules. Apps with five or fewer flat destinations render as before.

### Patch Changes

- 8d70326: Let React Server Components import `@gemsforge/ui` (GemsForge/ui#129). Modules that use hooks, context, event handlers, React Aria or React Hook Form now start with `'use client'`, so `Card`, `Tag`, `BannerHeader` and the other stateless parts render on the server, and `Button`, `Dialog`, `TagGroup`, `TextField` and the rest stay client components. The pure helpers (`renewalStatus`, `checklistSummary`, `processMapReach`, `DEFAULT_TONE_WORDS`, …) moved to server-safe modules; their exports are unchanged.
- Updated dependencies [8975394]
- Updated dependencies [9cdbc7c]
- Updated dependencies [cef4ac9]
  - @gemsforge/tokens@0.8.0

## 0.5.1

### Patch Changes

- **Visible change through `@gemsforge/tokens` 0.7.0:** control corners (`--r-ctl`) go from 10px to 6px in every theme, client themes included, and in GemsForge dark mode the forest band, featured cards and inverse areas get a 4px `--accent` top edge. To keep the old corner, set `--r-ctl: 10px` on your theme's element.
- 01f8099: `Checklist` keeps keyboard focus when it folds: ticking the last step from inside the list moves focus to the summary line instead of dropping it to the page body. Focus elsewhere on the page doesn't move.
- Updated dependencies [cf38fd9]
- Updated dependencies [73d308d]
  - @gemsforge/tokens@0.7.0

## 0.5.0

### Minor Changes

- cfdaf47: Add `Checklist` (#158, `.gf-checklist`): numbered rows with a status word kept right of a wrapping title, on a native `details`/`summary` that folds to "N of N steps done · Show the steps" once every row is done and opens again when a row is unticked.
- 55041ee: Add the dashboard cards (#151): `MeterCard` (`.gf-meter-card`), `Recap` (`.gf-recap`), `QACard` and `QAGrid` (`.gf-qa-card`, `.gf-qa-grid`) and `Lanes` (`.gf-lanes`), in the `gf-st-*` tones with a word and icon as well as colour, and a compact size (`density="compact"` or `.gf-compact`). Adds the helpers `formatDayFirst` (dates such as "18 Dec 2026") and `safeHref` (only http and https URLs become links).
- 7852a6b: Add the project notebook parts: `StatusTable` (`.gf-status-table`), `SlotTree` (`.gf-slot-tree`) and `Term` (`.gf-term`), plus the `neutral` tone (`.gf-st-neutral`) beside ok, watch and broken (#149).

  Add a compact size: `.gf-compact` on a part or any container (or `density="compact"` on StatusTable, SlotTree, Term, StatusPill, StatTile and StatusCard) steps text down to 14px, keeps slot chips on one line and uses 24px targets (WCAG 2.2 AA) instead of 44px, for dense desktop pages such as a project notebook. Contracts allow a 24px target only for a size named `compact`.

### Patch Changes

- 16b6b40: `AppShell` no longer renders a stray "0" when `banner` or `actions` is the number 0 (#159).
- Updated dependencies [cfdaf47]
- Updated dependencies [55041ee]
- Updated dependencies [7852a6b]
  - @gemsforge/tokens@0.6.0

## 0.4.0

### Minor Changes

- 81bc0a4: Add `DayRail` (one day as a planner column) and `StageBoard` (projects by stage with waiting-on-you and stuck tones), with their styles (#131).

### Patch Changes

- Updated dependencies [81bc0a4]
  - @gemsforge/tokens@0.5.0

## 0.3.0

### Minor Changes

- 0cf8af1: Dashboard kit parts (#120): the rest of the dashboard kit as components, so a page builds a whole dashboard from data. `StatTile` (number tile or large plain number), `StatusPill`, `StatusKey` (also used inside `ProcessMap`), `TimeBadge` (a time, or a countdown to the next run), `WhoTag`, `SectionHeading`, `SectionNav` (sticky jump links with 44px targets), `StatusCard`, `StepList`, `BarList` and `DayTimeline`, plus the helpers `formatClock`, `formatDuration`, `nowIn` and `nextRuns`. `components.css` adds `.gf-stat*`, `.gf-countdown`, `.gf-who`, `.gf-section-heading*`, `.gf-section-nav*`, `.gf-status-card*`, `.gf-steps*`, `.gf-bars*` and `.gf-day*`.
- 5556bfa: Dashboard parts (#98): `ProcessMap` (a data-driven column map of boxes and status lines, with linked path highlighting and a detail panel) and `RenewalCountdown` (a renewal card with status thresholds, "Cancel by" and an optional date field), taken from the "AI Workspace Jobs and Roles" dashboard. Both use the dashboard kit's ok, watch and broken trio. `components.css` adds `.gf-pmap*`, `.gf-renewal*`, `.gf-status-key*`, `.gf-status-pill`, `.gf-time-badge` and the `.gf-st-*` status classes.

### Patch Changes

- 449b485: Figma Code Connect for Button (#19): `figma/Button.figma.ts` links the GemsForge UI library's Figma Button to the React Button, with a test that every mapped prop is in the contract. Not published; see `docs/figma.md`. Storybook stays the source of truth.
- 2e82c0e: The forest band (#66): `BannerHeader` takes `variant: 'featured'`, a full-width green-black band for the page title (signature S3; owner-picked layout B4: a new `kicker` with the gem above a large Georgia title, no prism rule, a light button for primary and neutral actions), and `AppShell` takes an optional `banner` that runs it edge to edge beside the navigation. `components.css` adds `.gf-banner--band` and `.gf-shell__banner`. The wireframe starter uses the band as its page header.
- 2933117: Wireframes in Storybook (#62): a Wireframes section that opens in the Wireframe theme, a starter wireframe with its screen contract, and `docs/wireframes.md` on making one.
- 012fd2c: Theme fixes from the #34 review: `ThemeProvider` saves only a user's own choice (from `setTheme`, `setMode`, `ModeSwitch` or `ThemeSelect`) and never writes the defaults or a fallback on mount, so users who have not chosen keep following the app's defaults. `deriveAccentTokens` throws for a translucent colour (`#rrggbbaa` with alpha below 1), whose contrast would pass on paper but not on screen, and drops an opaque `ff` alpha.
- Updated dependencies [0cf8af1]
- Updated dependencies [5556bfa]
- Updated dependencies [2e82c0e]
- Updated dependencies [991835b]
  - @gemsforge/tokens@0.4.0

## 0.2.0

### Minor Changes

- 3f5d356: FocusLayout (#17): one main object with a slim rail, for screens where one thing leads. It is listed in the screen template registry.
- 8d3eb9c: Screen contracts (#16): `@gemsforge/ui/screens` validates a screen's layout template, regions, components (by library name and option), its loading, empty, error and success states, and breakpoints. The template registry ships as `@gemsforge/ui/screens/templates.json`; `npm run check` checks every `*.screen.json` next to its story.

### Patch Changes

- 5cb76de: devwiki screens: `Production` and `ProductionMobile` stories show the approved wireframes in the devwiki theme with no component changes; `docs/devwiki-production.md` lists the differences from the devwiki brief.
- Updated dependencies [5cb76de]
- Updated dependencies [3f5d356]
- Updated dependencies [8692359]
  - @gemsforge/tokens@0.3.0

## 0.1.0

### Minor Changes

- First published release (#47). React components styled by `@gemsforge/tokens`, written in TypeScript with typings (#39): component contracts and their checker (#2), the theme system (#4), base components built on React Aria Components (Button, TextField, Card, Dialog, Tag, TagGroup, #7), GemsForge variants (Icon, PrismMark, GlowCard, BannerHeader, #8), the form kit in `@gemsforge/ui/forms` with React Hook Form and Zod as optional peers (#9), layout templates (#10) and the accessibility checklist linked from every contract (#11).

### Patch Changes

- Updated dependencies [a6d3385]
- Updated dependencies [6731ad3]
- Updated dependencies [7d6fd28]
- Updated dependencies [bdceb57]
- Updated dependencies [9a749ee]
- Updated dependencies [00961bd]
- Updated dependencies [4022945]
- Updated dependencies [5d8ac4b]
- Updated dependencies [792d260]
  - @gemsforge/tokens@0.2.0
