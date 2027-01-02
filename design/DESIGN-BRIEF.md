# GemsForge UI design brief

> Round 1 is complete (7 Dec 2026): the signature element (S3 + S4), mood (M2, M3, M5), default density (L3) and the never-list (N8, N11) are decided. The six never-list items the owner marked **Unsure** were settled on 23 Dec 2026 (#183): N4, N9 and N10 are **Never**; N2, N12 and N13 are **Fine** (§7).

Read this whole file before designing any GemsForge UI screen. It overrides default layout habits.

The choices here come from the owner reacting to side-by-side options (`design/picker-*.html`). Words in **bold** are shared vocabulary (see the glossary).

### Decided vs proposed

Only these are the owner's decisions. Rows carried over from earlier work cite where they were recorded; where the source does not quote the owner, the "Owner's words" column says so rather than inventing a quote.

| Area | Decision | Owner's words | Picker or source |
|---|---|---|---|
| Base look | The GemsForge brand kit is the base: signature greens and the BRAND.md fonts. Aura Logbook's Prism Garden is Aura's own theme family, no longer the company base. Client themes stay separate | Not quoted. Recorded as "The owner approved a reconciled direction" (7 Dec 2026). Confirmed by the owner on 7 Dec 2026 during #29 review: "confirmed, the 7 Dec direction is final". | GemsForge/dev-wiki-api `docs/roadmap/GemsForge-UI-Library-Milestone.md`, "Decision update (2026-12-07)", PR 77 (open, not merged); applied here in #5 and `packages/tokens/docs/tokens.md` ("Layer 1": "Owner direction, 7 Dec 2026") |
| Brand colours (layer 1) | Forest `#365e3c`, green-black `#1f2a22`, off-white `#f4f4f2` (`packages/tokens/tokens/brand.json`) | Not quoted. "Owner direction, 7 Dec 2026". Confirmed by the owner on 7 Dec 2026 during #29 review: "confirmed, the 7 Dec direction is final". | Same as above; `packages/tokens/docs/tokens.md` |
| Fonts | Georgia for display headings, the Avenir Next system stack for interface text, a system monospace for code. This **supersedes** the 25 Nov 2026 picks (Manrope body B5, IBM Plex Mono code K1, per-app headings) for GemsForge | Not quoted. The milestone marks the 25 Nov font decision "superseded 2026-12-07, see the decision update". Confirmed by the owner on 7 Dec 2026 during #29 review: "confirmed, the 7 Dec direction is final". | Milestone decision update (PR 77); GemsForge/ui #5 scope change; `packages/tokens/docs/fonts.md` |
| Gem style | **G1, restrained spa**: soft rounded surfaces; gems appear only in the small prism mark and thin colour accents; no gem-shaped panels | Not quoted. Recorded as "decided (2026-11-25)" | GemsForge/dev-wiki-api `design/gem-style-picker.html`; milestone "Open decisions" 2. Not superseded by the 7 Dec update; the `--prism-*` tokens and PrismMark implement it |
| GemsForge dark mode | The `dark` values in `packages/tokens/tokens/themes/gemsforge.json` | Not quoted. "Owner confirmed, 7 Dec 2026" | #24, `packages/tokens/docs/tokens.md` (Decisions) |
| Control borders and focus | `--control-line`, `--focus`, `--focus-on-dark` as set in every theme | Not quoted. "Owner confirmed, 7 Dec 2026" | #24, `tokens.md` |
| Status colours | `--warn`, `--info` and their backgrounds | Not quoted. "Owner confirmed, 7 Dec 2026" | #24, `tokens.md` |
| Brand neutrals | GemsForge `--surface-2`, `--line`, `--tint`, `--on-dark-muted` | Not quoted. "Owner confirmed, 7 Dec 2026" | #24, `tokens.md` |
| Space | The 4px-based `--space-1` to `--space-10` scale | Not quoted. "Owner confirmed, 7 Dec 2026" | #24, `tokens.md` |
| Signature elements | **S3 forest band** first, **S4 soft glow card** second: a deep green-black header band with the mark and page title, and the one leading card glowing softly in forest with the prism mark in its corner | "I'm drawn to these two. They remind me of my aura loogbook and recent email templates." (7 Dec 2026) | `design/picker-signature.html` (round 1, #29) |
| Forest band layout | **B4, refined in place**: the band stays beside the navigation, a kicker with the gem above a large Georgia title, no rainbow rule, more air, a solid light button | No words given (7 Dec 2026); picked after calling the first build "pretty amateur" | `design/picker-band.html` (#66) |
| Forest band in dark mode | **D0's colour with D4's forest top edge**: the band stays nearly black (`--dark` `#0a0f0c`), with a 4px `--accent` line along the top and the thin `--line-strong` line below. Featured cards and inverse blocks get the same top edge | "This is really hard to decide. The black is just softer on the eyes. I also think the other colors would look good as well in dark mode", then, asked whether to leave it as is or add D4's edge: "Add the D4 top edge" (22 Dec 2026) | `design/picker-dark-band.html` (#64) |
| Mood, in order | **M2 precise**, **M3 warm and human**, **M5 confident**. The first wins conflicts | "I like the precise for the button shape and the code like text. Merging 3 and 2 could be nice." (7 Dec 2026) | `design/picker-mood.html` (round 1, #29) |
| Control corners | **R6, 6px**: `--r-ctl` is 6px for buttons, fields and every other control, in every theme. Client themes follow it. Card, panel and pill corners are unchanged | "Not too round and not too square." (22 Dec 2026) | `design/picker-corners.html` (#65) |
| Default density | **L3, focus + side rail**: one main object with a slim rail beside it for context; the rail drops below on phones. The owner also liked L4 (compact list) | "I like L3 and L4. Tough pick." (7 Dec 2026) | `design/picker-density.html` (round 1, #29) |
| Default size | **Small by default**: 14px text, 24 to 30px page titles and 36px controls (44px on touch), and an app's page doesn't scroll on a laptop. The earlier, larger sizes are opt-in with `data-size="large"`. The exact values are the agent's proposal, which the owner liked | "That normal size is ridiculously large." and "I like your suggestion, but that should be the default, not compact." (1 Jan 2027). This replaces the opt-in app size picked earlier the same day | #289; `packages/tokens/docs/tokens.md` (Sizes) |
| Default screen look | Every app screen: **grouped table** (columns, grouped by status) for a list, with a **Board** button that shows the same work as a board when it moves through stages; **strong** status color (solid labels, whole row tinted); **what needs you** at the top with one clear next step and counts below; **icons, logos and initials**, each in place of a word and never beside it in a table or board; a **flow map** to explain a process | "I prefer easy to scan and digestable content", then the five picks, no further words (1 Jan 2027). For lists the first pick was one table; the owner then said "I meant grouped table and board" and chose "Grouped table, with a Board button". The agent had suggested medium color | `design/picker-app-style.html`, answers in chat on 1 Jan 2027, recorded in [#301](https://github.com/GemsForge/ui/issues/301) |
| Never-list | **Never:** N8 gem-shaped panels; N11 warm beige or linen pages. **Fine:** N1, N3, N5, N6, N7, N14. **Unsure:** N2, N4, N9, N10, N12, N13 (settled 23 Dec 2026, next row) | No words given (7 Dec 2026); the answer was given as Never / Fine / Unsure per item | `design/picker-never.html` (round 1, #29) |
| Never-list, the six Unsure items | **Never:** N4 a marketing landing page inside an app; N9 prism hues as text, fills or status; N10 purple/blue gradients, glassmorphism, neon glows. **Fine:** N2 same-size grids; N12 Title Case and exclamation marks; N13 bubbly or rounded display fonts | Answers chosen per item, no further words (23 Dec 2026). On N2 the owner first said "The proposed \"Never\" option look wrong. I'm so confused. I unsure of what I chose.", then, asked whether a screen like the equal-tile example is ever wanted: "A is fine" | `design/picker-never-unsure.html`, answers in chat on 23 Dec 2026, recorded in [#183](https://github.com/GemsForge/ui/issues/183) |
| Per-app heading fonts | Product themes may override only their heading font. devwiki: Bricolage Grotesque ("slightly irregular … editorial"); Aura Logbook may keep its own heading serif (Cormorant Garamond) | devwiki: "slightly irregular … editorial" (devwiki brief). Aura: not quoted | GemsForge/dev-wiki-api `design/DESIGN-BRIEF.md`, `design/aura-serif-picker.html`; milestone decision update ("may keep its own heading serif") |

Everything else in this brief is **proposed**. Treat proposals as defaults the owner may still change; never describe them as the owner's choice.

### Open

Nothing. The six never-list items left **Unsure** in round 1 were settled on 23 Dec 2026 (#183). The rows marked *proposed* below are defaults, not open questions.

Not asked, because already decided: the heading font (Georgia, brand kit), colours and the gem style.

## 1. What GemsForge UI is

*Proposed, from the repository README and the UI library milestone; the owner has not reviewed this wording.*

GemsForge UI is the shared design system ("the materials") for every GemsForge project: tokens (`@gemsforge/tokens`), React components (`@gemsforge/ui`) and the Tamagui set (`@gemsforge/ui-tamagui`), each component with a written contract. It decides a button size, a form error style or a page layout once, so apps and agents stop re-deciding them.

- Audience: GemsForge developers and AI agents building screens, and through them the people who use GemsForge products and client sites.
- The main job: build an accessible, on-brand screen quickly from decided parts.
- GemsForge itself: digital solutions focused on accessibility, usability, workflow optimisation and digital literacy, refining complexity into clear, usable tools.

## 2. Signature elements

**Decided (7 Dec 2026, `design/picker-signature.html`):** first **S3**, second **S4**. Owner's words: "I'm drawn to these two. They remind me of my aura loogbook and recent email templates."

1. **S3, the forest band.** A deep green-black header band (`--dark`, text in `--on-dark` and `--on-dark-muted`) running full width at the top of the page, with a small uppercase kicker carrying the prism mark above a large Georgia page title, no prism rule, and a light button (layout **B4**, `design/picker-band.html`); content sits on the off-white page below. The colour carries the brand. `BannerHeader` with `variant: 'featured'` draws it (#66); in an app it goes in `AppShell`'s `banner`, edge to edge beside the navigation.
2. **S4, the soft glow card.** The one leading card on a screen glows softly in forest (the GlowCard), with the small prism mark in its corner. Every other card stays flat, so one thing always leads.

Both keep the decided G1 rule: the **prism mark** is the one gem; prism hues appear only in it and in thin accents, never as text, fills behind text, status or gem-shaped panels.

**Dark mode, decided (22 Dec 2026, `design/picker-dark-band.html`, #64):** keep the near-black colour (**D0**) and add the forest top edge (**D4**). `--dark` stays `#0a0f0c`, close to the dark page (`#111713`), so a 4px `--accent` line along the top makes the band visible and the thin `--line-strong` line below marks where it ends. Featured cards and inverse blocks get the same top edge. Light mode and other themes have none. Owner's words: "This is really hard to decide. The black is just softer on the eyes. I also think the other colors would look good as well in dark mode", then "Add the D4 top edge". D1 deep forest, D2 bold forest and D3 lifted green-black were not picked; using one needs a new decision.

*Proposed, not decided:*

- At most one glow card per screen, and none inside the band.

## 3. Mood, in priority order

**Decided (7 Dec 2026, `design/picker-mood.html`).** Owner's words: "I like the precise for the button shape and the code like text. Merging 3 and 2 could be nice."

1. **M2, precise.** Engineered and exact: clear labels, monospace details, nothing decorative. Wins when moods conflict.
2. **M3, warm and human.** Friendly and plain-spoken: short, kind sentences, people first, no jargon.
3. **M5, confident.** Professional and assured: direct statements, solid forest fills, clear calls to action.

**Control corners, decided (22 Dec 2026, `design/picker-corners.html`, #65):** "the button shape" is a **6px** corner (R6), the one in the M2 sample. Owner's words: "Not too round and not too square." It is the shared `--r-ctl`, so client themes follow it too (owner's answer in the same picker: "Follow the new corner").

**What "nothing decorative" means (proposed, 1 Jan 2027):** icons, app logos, initials and status color carry information, so they belong on a screen. A picture that only fills space doesn't.

*Proposed, not decided (how to read "merging 3 and 2"):*

- Precise in form, warm in words: exact layout, labels and monospace details (IDs, versions, counts) from M2, with M3's plain, kind sentences in messages, empty states and help.

## 4. Brand

- **Theme:** the GemsForge brand theme (`data-theme="gemsforge"`, the default), light and dark. Decided (base look, 7 Dec 2026).
- **Layer 1, read-only:** `--brand-forest #365e3c`, `--brand-green-black #1f2a22`, `--brand-off-white #f4f4f2`. Only the GemsForge theme references them; no theme repeats or redefines them.
- **Product themes** (Prism Garden for Aura Logbook, devwiki) map the semantic tokens and may override only `--font-heading`. They never redefine the brand layer. **Client themes** (espresso, ivory, onyx) are a separate slot and never part of the GemsForge brand; a client project uses the client's identity.
- **Mark:** the PrismMark, a small five-sided gem in the `--prism-*` hues, beside the GemsForge wordmark. Static, no motion. Decided as part of G1; size and placement rules beyond that are proposed.
- **Proposed:** keep the wordmark in the interface font, weight 800, in `--heading`; never recolour it to a gradient.

## 5. Tokens

Use the semantic tokens from `@gemsforge/tokens`, generated to **`packages/tokens/dist/tokens.css`** (also `tokens.json`, MUI and Tamagui outputs). Never hard-code hex values in a screen; never edit `dist/` by hand. The full list and every contrast ratio: `packages/tokens/docs/tokens.md` and `packages/tokens/docs/contrast.md`.

### Colour (GemsForge theme; decided rows above)

| Token | Light | Dark | Job |
|---|---|---|---|
| `--bg` | `#f4f4f2` (off-white) | `#111713` | Page |
| `--surface` / `--surface-2` | `#ffffff` / `#eceeea` | `#18201b` / `#1e2822` | Cards and inputs / alternate sections |
| `--ink` / `--heading` | `#1f2a22` (green-black) | `#e6ece7` / `#f3f6f3` | Body text / headings |
| `--muted` | `#5f6b66` (sage) | `#a7b4ab` | Secondary text |
| `--accent` | `#365e3c` (forest) | `#8fc49a` | Primary fills; `--on-accent` on top |
| `--tint`, `--tint-line` | `#e6eee6`, `#c5d6c6` | `#1f3325`, `#2f4a36` | Selected and active states |
| `--dark` | `#1f2a22` | `#0a0f0c` | Inverse blocks |
| `--focus` | `#365e3c` | `#a8d4b1` | Focus rings (3:1) |
| `--prism-orchid`, `-tide`, `-leaf`, `-sun`, `-rose` | `#815f7e`, `#2d7180`, `#5e7f4e`, `#e3a63b`, `#c79a98` | same | PrismMark and thin accents only (G1) |

Status (`--danger`, `--ok`, `--warn`, `--info` and `-bg`) and line tokens are in `tokens.md`.

### Type (decided)

| Role | Token | Stack |
|---|---|---|
| Display: page and hero titles, large headings | `--font-serif` | Georgia, 'Times New Roman', serif |
| Interface and body | `--font-sans` | 'Avenir Next', Avenir, Figtree, 'Segoe UI', system-ui, sans-serif |
| Code, IDs, keys | `--font-mono` | ui-monospace, SFMono-Regular, Menlo, Consolas, monospace |

Sizes `--fs-meta` 12 to `--fs-h1` 24–30 (44–76 in the large size); weights `--fw-body` 400, `--fw-title` 600, `--fw-strong` 700; line heights `--lh-tight` 1.08, `--lh-title` 1.25, `--lh-body` 1.5. Platform mapping and licences: `packages/tokens/docs/fonts.md`.

### Shape, space, depth (space and control corners decided; the rest proposed)

- Space: `--space-1` 4px to `--space-10` 56px, or 104px in the large size (#289).
- Radius: `--r-ctl` 6 (decided, §3) · `--r-card` 16 · `--r-panel` 22 · `--r-pill` (proposed, from the tax client set).
- Depth: `--sh-1` resting · `--sh-2` hover · `--sh-3` floating (proposed).
- Layout: `--layout-wrap` 1180px · `--layout-measure` 68ch · `--layout-side` 240px · `--layout-narrow` 440px (proposed).

### Motion (proposed)

`--dur-fast` 120ms, `--dur-base` 200ms, `--ease-standard`. Honour `prefers-reduced-motion`. The PrismMark never animates.

### Access (proposed defaults, from the token scales)

`--focus-width` 3px, `--focus-offset` 3px, `--target-min` 36px with a mouse and 44px on touch screens and phones (#289); text 4.5:1 and controls 3:1 on every surface (`contrast.md`).

## 6. Layout principles

**Decided (7 Dec 2026, `design/picker-density.html`):** the default density is **L3, focus + side rail**: one main object, with a slim rail beside it for context (filters, related items), which drops below the main object on phones. Owner's words: "I like L3 and L4. Tough pick." In `@gemsforge/ui` this is `FocusLayout`.

**Default screen look, decided (1 Jan 2027, `design/picker-app-style.html`, #301).** Copy the Storybook story **Screens / WorkToday** to start.

| Pick | Part |
|---|---|
| What needs you, first on the page | `NextUp` |
| Grouped table, strong color, with a Board button | `StatusTable` with `groups` and `emphasis="strong"`, `SegmentedToggle`, `WorkBoard` |
| Icons, logos and initials | `AppLogo` in place of an app's name, `KindIcon` on headings and flow map steps, `Initials` only where a name doesn't fit |
| Flow map | `FlowMap` |

Status color never stands alone: each label keeps its word. **Say it once (decided, 1 Jan 2027):** a status is written in one place, so a table grouped by status has no status column and no counts above it. Owner's words on the first version: "the status read 3 times on the table is wild work". Client sites use the same layout in their own colors.

**Icon or text, not both (decided, 2 Jan 2027):** in a table or board, each thing is a picture or a word. Owner's words: "Commit to the icon or the text. Not both. It's too crowded on both table and board." **Proposed by the agent:** an app is its logo; people, kinds and statuses are words, because their icons don't say enough alone. This replaces the earlier pairing of icons and initials with words there.

*Proposed, not decided:*

- L4 (compact list: a tight table with short rows) for screens whose main object is a list of records, such as admin and console tables, since the owner liked it too. The table is then the one leading object, with the rail beside it.
- One element leads on most screens. Equal-weight grids are allowed (N2 Fine, 23 Dec 2026), so use them only where no item matters more, such as a settings or app-picker page.
- Body text no wider than `--layout-measure` (68ch).
- Use the layout templates in `@gemsforge/ui` (AppShell and the layouts under `packages/ui/src/layouts`) and the breakpoints `--bp-sm` 600, `--bp-md` 900, `--bp-lg` 1200; no horizontal scroll at 390px.
- Separate sections with space before boxes and lines.

## 7. Do / Never

### Do (proposed)

- Use semantic tokens only; let themes and modes do the switching.
- Keep gems to the PrismMark and thin accents (decided, G1).
- Write short, plain labels. Sentence case is the default, but Title Case and exclamation marks are allowed (N12 Fine, 23 Dec 2026).

### Required regardless of taste (accessibility)

These come from the accessibility checklist (`packages/ui/docs/accessibility.md`) and WCAG 2.2 AA, which every GemsForge screen must meet. They are not design preferences, so an answer on the never-list doesn't change them:

- **Colour is never the only signal** (WCAG 1.4.1): status and meaning also have a word or an icon. The owner marked N14 "Fine" as a never-list preference; this requirement still applies.
- Text contrast 4.5:1, controls and focus 3:1, targets at least 44px, a visible focus ring, and reduced motion honoured.

### Never (owner's decisions)

N8 and N11 were decided 7 Dec 2026 in `design/picker-never.html` (no words given); N4, N9 and N10 on 23 Dec 2026 in `design/picker-never-unsure.html` (#183). UI checks mark each one pass or fail on every screen:

- **N8 Gem-shaped panels:** no faceted or chamfered cards and buttons, and no saturated gem fills. Gems stay in the PrismMark and thin accents (G1).
- **N11 Warm beige or linen pages:** no kraft, parchment or linen page colours. The GemsForge page is the neutral off-white `--bg` (`#f4f4f2`). It covers the GemsForge, product and wireframe themes, **not client themes** (owner, 7 Dec 2026: asked whether it should apply to client themes too, answered "no"). A client theme such as espresso (`#f8f3ea`, a warm cream page) may keep its own page colour.
- **N4 A marketing landing page inside an app:** a signed-in screen opens with the work (the list, the record, the next task), never a hero, slogan and feature cards. Decided 23 Dec 2026 (#183).
- **N9 Prism hues as text, fills or status:** the `--prism-*` hues appear only in the PrismMark and thin accents; status uses `--ok`, `--warn`, `--danger`, `--info`. Decided 23 Dec 2026 (#183); it matches G1 and the token rule.
- **N10 Purple/blue gradients, glassmorphism, neon glows:** no purple or blue gradients, frosted-glass panels or glowing neon edges. The decided S4 soft forest glow on the one leading card is not a neon glow and stays. Decided 23 Dec 2026 (#183).

### Fine for GemsForge (owner's answers)

The owner marked these **Fine**, so they are not never items for GemsForge (devwiki's own never-list still applies to devwiki):

- Round 1 (7 Dec 2026): N1 hero + three cards, N3 dashboard chrome, N5 emoji or stock icon sets, N6 fake metrics, N7 changing the logo or wordmark, N14 colour as the only signal (but see the accessibility requirement above).
- 23 Dec 2026 (#183): N2 same-size grids where nothing leads, N12 Title Case headings and exclamation marks, N13 bubbly or rounded display fonts. Georgia stays the decided display font and L3 (one leading object) the decided default density; these answers only mean a screen that differs is not a never-list failure.

## 8. References

| Reference | Use |
|---|---|
| `design/picker-signature.html`, `picker-mood.html`, `picker-density.html`, `picker-never.html` | Round 1 pickers (#29), on GemsForge content, light and dark, built from `@gemsforge/tokens` (a dated snapshot of the GemsForge theme; regenerate with `node design/pickers/build.mjs` after a token change) |
| `design/picker-never-unsure.html` | The six Unsure never-list items (#183), each allowed (A) and banned (B), light and dark. A dated token snapshot; regenerate with `node design/pickers/build-never-unsure.mjs` |
| `design/picker-app-style.html` | Default screen look picker (#301): five questions on a made-up practice, with the picks recorded above. A dated snapshot |
| `design/picker-corners.html` | Control corner picker (#65): 10, 8, 6 and 4px on the real controls, with the Espresso client theme. A dated snapshot from before the change |
| `packages/tokens/catalog/index.html` | Token catalog: colours, type, space, buttons, cards, badges, dialog, alerts |
| `packages/ui` Storybook (`npm run storybook -w @gemsforge/ui`) | Component and screen stories, including GlowCard, BannerHeader and the EntriesDashboard screen |
| GemsForge/dev-wiki-api `design/gem-style-picker.html` | The G1 decision (G2 faceted jewel and G3 spa with gem accents not picked) |
| GemsForge/dev-wiki-api `design/DESIGN-BRIEF.md` | devwiki's product brief; its never-list is devwiki's, not GemsForge's |
| GemsForge/dev-wiki-api `design/gemsforge-font-specimen.html`, `font-picker-body-code.html` | Superseded font rounds (pairings A–F; B5 Manrope, K1 IBM Plex Mono). No pick from the specimen was recorded |
| `design/references/` | Liked and rejected screenshots (none yet) |

## 9. Glossary

- **Brand kit / layer 1**: the three GemsForge colours in `brand.json`; read-only.
- **Semantic token**: a colour named for its job (`--surface`, `--accent`), which every theme defines.
- **Theme**: a set of values for the semantic tokens (GemsForge brand, a product family such as Prism Garden, or a client identity).
- **PrismMark**: the small five-sided GemsForge gem.
- **G1, restrained spa**: the decided gem style; gems only in the mark and thin accents.
- **Signature element**: the one or two things that appear on every main screen and make it recognisably GemsForge.
- **Density**: how much fits on a screen; airy to compact.
- **Display font**: the font for big titles (Georgia). **Interface font**: the one for reading and controls (Avenir Next stack).
- **Never-list**: what UI checks test every screen against; only the owner's items are binding (N4, N8, N9, N10, N11).
