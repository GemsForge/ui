# Components

Load a tokens file, then `components/components.css`. Plain class names, no JavaScript, so static pages, server-rendered pages and React use the same markup. All rules sit in `@layer gf.base, gf.components, gf.utilities`, so a product's own unlayered CSS overrides them without `!important`. Live examples: `catalog/index.html`.

Every control is at least 44px tall and shows a 3px `--focus` ring on `:focus-visible`. Inside `.gf-inverse` or `.gf-card--featured` the ring switches to `--focus-on-dark`.

## Base (`gf.base`)
Box sizing, body type and colour, heading scale, link colour, the focus ring, and a `prefers-reduced-motion` reset. Skip this layer only if the product already sets its own base.

## Skip link
```html
<a class="gf-skip" href="#main">Skip to content</a>
```
First element in `<body>`; appears on focus.

## Button
```html
<button class="gf-btn">Send message</button>
<button class="gf-btn gf-btn--secondary">Cancel</button>
<a class="gf-btn gf-btn--ghost" href="/work">See our work</a>   <!-- on images or dark bands -->
<button class="gf-btn gf-btn--dark">Book a call</button>
<button class="gf-btn gf-btn--lg">Get started</button>
```
Also `gf-btn--outline` (outline primary), `gf-btn--danger` and `gf-btn--outline-danger` (destructive), `gf-btn--ghost-danger` (with `gf-btn--ghost`), `gf-btn--block` (full width), `aria-pressed="true"` (toggle) and `aria-busy="true"` with a `<span class="gf-spinner" aria-hidden="true">` (loading; the spinner stops under reduced motion). `@gemsforge/ui` `Button` maps its `variant` and `tone` onto these; it is a React Aria Button, so the styles also follow `data-pressed` (pressed, keyboard included) and `data-pending` (loading: `aria-disabled` but not dimmed).

One primary per view. Use `<a>` for navigation and `<button>` for actions. Disabled: `disabled` or `aria-disabled="true"`; say why nearby, since disabled text is exempt from contrast and harder to read.

## Card
```html
<article class="gf-card">
  <p class="gf-kicker">Service</p>
  <h3 class="gf-card__title">Workflow audit</h3>
  <p class="gf-card__body">…</p>
</article>
```
`gf-card--quiet` is a muted card for secondary options. `gf-card--interactive` lifts on hover (for a card that is itself a link). `gf-card--featured` is the inverse card for the one item that should stand out.

## Inverse band
`<div class="gf-inverse">` gives a `--dark` block with `--on-dark` text, muted paragraphs and the on-dark focus ring. Buttons inside keep their own colours; use `gf-btn--ghost` for a secondary action.

In GemsForge dark mode, where `--dark` is close to the page colour, inverse blocks, featured cards and the forest band get a 4px `--accent` line along the top. Light mode and the other themes don't have it.

## Badge and tag
`gf-badge` plus `--accent`, `--ok`, `--warn`, `--danger` or `--info`. A badge is text, not a control: never the only way to show a state that needs action. A removable filter is a button: `<button class="gf-badge gf-tag gf-tag--removable" type="button" aria-label="Remove filter Open">Open <span aria-hidden="true">×</span></button>`. The tag looks 24px tall; its hit area is at least 44px each way and reaches 10px past the tag, so put removable tags in `<div class="gf-tag-list">` (20px row and column gaps) or space them at least 20px apart, or a press can land on the neighbouring tag. A disabled removable tag (`disabled`) dims and shows a not-allowed cursor.

`@gemsforge/ui` `TagGroup` (React Aria) uses `<div class="gf-tag-group">` with a `gf-label` and a `gf-tag-list` grid of tags (`gf-badge gf-tag`, rows with `data-hovered`, `data-selected`, `data-disabled`). A removable tag holds `<button class="gf-tag__remove">`, whose hit area covers the tag at 44px or more each way, as above; `gf-tag--selectable` tags are their own 44px target and the × gets a 44px area centred on it. Selected tags take the accent fill with a ring.

## Dialog
```html
<dialog class="gf-dialog" aria-labelledby="t" aria-describedby="d">
  <div class="gf-dialog__inner">
    <div class="gf-dialog__header"><h2 id="t" class="gf-dialog__title">Delete this client?</h2>
      <button class="gf-dialog__close" type="button" aria-label="Close"><span aria-hidden="true">×</span></button></div>
    <p id="d" class="gf-dialog__description">This can't be undone.</p>
    <div class="gf-dialog__body">…</div>
    <div class="gf-dialog__actions">…buttons, main action last…</div>
  </div>
</dialog>
```
Open it with `showModal()`. `@gemsforge/ui` `Dialog` renders the same classes on React Aria elements instead: `div.gf-dialog-overlay` (the backdrop, fixed over the viewport) > `div.gf-dialog` > `section.gf-dialog__inner[role=dialog]`, animated on `data-entering` and `data-exiting`. `gf-dialog--sm` and `--lg` change the width; `gf-dialog--danger` marks a destructive confirmation. It fades in over `--dur-base`, and not at all under reduced motion.

## Alert
```html
<div class="gf-alert gf-alert--ok" role="status"><strong>Message sent.</strong> We'll reply within one business day.</div>
<div class="gf-alert gf-alert--danger" role="alert"><strong>We couldn't send your message.</strong> Try again.</div>
```
`role="status"` for confirmations, `role="alert"` for errors. Lead with what happened, then what to do.

## Form field
```html
<div class="gf-field">
  <label class="gf-label" for="email">Email</label>
  <input class="gf-input" id="email" type="email" aria-invalid="true" aria-describedby="email-err">
  <p class="gf-error" id="email-err">Enter an email address like name@example.com.</p>
</div>
```
`gf-input` styles `input`, `select` and `textarea`; `gf-input--xs`, `--short` and `--medium` limit the width, and `<span class="gf-required" aria-hidden="true">*</span>` in the label marks a required field (with the native `required` attribute). Always a visible `<label>`; tie hints and errors with `aria-describedby`; mark errors with `aria-invalid="true"` (the border thickens as well as turning red, so colour isn't the only cue). Checkbox or radio: `<label class="gf-check"><input type="checkbox"> Email me a copy</label>`.

## Form kit
```html
<form novalidate aria-label="Sign in">
  <div class="gf-alert gf-alert--danger gf-error-summary" tabindex="-1" aria-labelledby="sum-title">
    <div role="alert">
      <h2 class="gf-error-summary__title" id="sum-title">There is a problem</h2>
      <ul class="gf-error-summary__list"><li><a href="#email">Enter your email address</a></li></ul>
    </div>
  </div>
  <fieldset class="gf-fieldset"><legend class="gf-legend">Contact by</legend> …checkboxes… </fieldset>
  <div class="gf-form-actions"><button class="gf-btn" type="submit">Save</button></div>
</form>
<form class="gf-search" role="search"> …one gf-field and a button… </form>
```
The error summary takes focus after a failed submit (it has a visible outline even after a mouse click), and its links are 44px tall. `gf-form-actions` lines buttons up at the end; `gf-form-actions--start` at the start. `@gemsforge/ui/forms` renders all of this ([form kit](../../ui/docs/forms.md)).

## Layouts
`gf-shell` (with `__header`, `__brand`, `__actions`, `__nav`, `__icon`, `__main`), `gf-page-head`, `gf-list-detail` (`data-view="list"` or `"detail"` picks the pane below 900px), `gf-settings`, `gf-auth` (`__header`, `__main`, `__panel`, `__title`, `__footer`) and `gf-steps` (`aria-current="step"`, `data-done`). The shell's `nav` is a sidebar from 900px (`--bp-md`) and a bottom tab bar below it. Widths use `--layout-side`, `--layout-measure` and `--layout-narrow`. `@gemsforge/ui` renders all of these ([layout templates](../../ui/docs/layouts.md)).

## Navigation
```html
<nav aria-label="Main"><ul class="gf-nav">
  <li><a class="gf-nav-link" href="/" aria-current="page">Overview</a></li>
</ul></nav>
```
The current page is marked with `aria-current="page"`, which also styles it.

## Segmented control
```html
<div class="gf-segmented" role="group" aria-labelledby="mode-label">
  <button type="button" aria-pressed="true">Auto</button>
  <button type="button" aria-pressed="false">Dark</button>
</div>
```
For two to four mutually exclusive options that apply at once. Keep `aria-pressed` in step from script. Each button looks 36px high and has a 44px click area. In React, use [`SegmentedToggle`](../../ui/docs/components.md#segmentedtoggle).

## Workspace and click-to-edit
`gf-workspace` (with `__grid`, `__menu`, `__icon`, `__badge` and `__pane`) is a framed panel with a dark section menu beside the chosen section. `gf-edit-surface` (with `__bar`, `__title`, `__hint`, `__actions`, `__status` and `__stage`) is the bar over a page or email being edited. `gf-editable__text` is a piece of text changed in place. They need script, so use the React components in [`@gemsforge/ui`](../../ui/docs/components.md#workspace-editsurface-and-editabletext).

## Icon button
```html
<button type="button" class="gf-btn gf-btn--secondary gf-icon-btn" aria-label="Copy"><span class="gf-btn__icon" aria-hidden="true"><svg>…</svg></span></button>
```
A button with an icon only, at least 44px square. For no border, use `gf-btn gf-btn--ghost gf-icon-btn gf-icon-btn--quiet`. `gf-tip` styles the box that shows its name; the page places it. In React, use [`IconButton`](../../ui/docs/components.md#iconbutton), which does that for you.

## GemsForge signature (G1)
`gf-prism-mark` (with `gf-icon`, sized by the element's width and height) is the small gem. `gf-accent-rule` is the thin 48px prism rule. `gf-card--glow` is the soft accent glow, and `gf-card--accent` adds a prism rule along a card's top. `gf-banner` (with `__text`, `__titlebar`, `__title`, `__lead`, `__actions`, `__art`) is the compact page introduction; `gf-banner gf-banner--band` with `gf-card--featured` is the forest band (signature S3, #66), full width and square on `--dark`, with `gf-banner__kicker` above a Georgia title (B4), and `gf-shell__banner` is the `AppShell` slot that runs it edge to edge. Gems appear only in the mark and these thin accents. Under `data-theme="wireframe"` they turn grey.

## Project notebook parts (#149)
For pages without React, the same markup the `@gemsforge/ui` components render. Tones are `gf-st-ok` (solid), `gf-st-watch` (dashed), `gf-st-broken` (dotted) and `gf-st-neutral` (plain border, no tint); every tone also shows a word.

- **Term:** `span.gf-term` > `button.gf-term__word[aria-describedby]` (dotted underline) + `span.gf-term__tip[role=tooltip]` with `gf-term__def` and an optional `gf-term__example`. CSS alone shows the tip on hover and focus. With script, set `data-ready` on `.gf-term`, toggle `data-open`, place the tip with fixed `top`/`left` and set `data-place="top"` when it flips; Escape removes `data-open`.
- **StatusTable:** `div.gf-status-table-set` > optional `ul.gf-status-table__key` (one `li.gf-st-<tone>` per tone), `p.gf-status-table__hint` (shown at 700px and under; with script, add `data-ready` to the set and `data-overflow` only while the table is wider than its box), `div.gf-status-table-wrap[role=region][tabindex=0][aria-labelledby=<caption id>]` (scrolls sideways) > `table.gf-status-table`. Rows `tr.gf-status-table__row.gf-st-<tone>` with `th[scope=row]` and `span.gf-status-table__word`; group rows `tr.gf-status-table__group` > `th[scope=rowgroup][colspan]` with `span.gf-status-table__count`; number cells `.gf-status-table__num`, optionally `.gf-st-<tone>`.
- **SlotTree:** `section.gf-slot-tree[aria-label]` with `--gf-slot-branches: 2` to `4` > `p.gf-slot-tree__root`, `ul.gf-slot-tree__branches` > `li.gf-slot-tree__branch` > `h3.gf-slot-tree__label` + `ul.gf-slot-tree__slots[aria-label=<branch name>]` > `li.gf-slot-tree__slot.gf-st-<tone>` > a Term whose button also has `gf-slot-tree__chip`, ending in `span.gf-slot-tree__word` (" · Open"). Under 560px of its own width the branches stack along a spine.

- **Compact size:** add `gf-compact` to a part, or to a container to make a whole page dense (a project notebook). Text steps down to 14px body and 12px captions, spacing and radii tighten, slot chips stay on one line (about 26px tall, ellipsis only if a name can't fit), table cells, pills, stat tiles, status cards and section badges shrink. Targets drop to 24px (WCAG 2.2 AA 2.5.8) instead of 44px, so use it for pages read on a desktop and keep the default size for touch-first screens. In React, pass `density="compact"`.

## Dashboard cards (#151)
For pages without React, the same markup the `@gemsforge/ui` components render. Tones are the `gf-st-*` set; every tone also shows a word.

- **MeterCard:** `article.gf-meter-card.gf-st-<ok|watch|broken>` > `h3.gf-meter-card__name`, `p.gf-meter-card__count` ("`strong.gf-meter-card__used` of N used"), `span.gf-meter-card__bar[aria-hidden]` > `i` with an inline `width` percentage, `p.gf-meter-card__state` (icon and words), optional `p.gf-meter-card__note`.
- **Recap:** `section.gf-recap[aria-label]` > three `div.gf-recap__col.gf-st-<ok|broken|watch>` > `h3.gf-recap__title` (icon, word, `span.gf-recap__count`) and `ul.gf-recap__list` > `li.gf-recap__item` (an `a` for http or https links, else a `span`, then `time.gf-recap__date[datetime]` day first), or `p.gf-recap__empty` ("None.").
- **QACard / QAGrid:** `ul.gf-qa-grid[aria-label]` > `li` > `a.gf-qa-card.gf-qa-card--link.gf-st-<ok|watch|broken>[href]`, named by its own text (an `article[aria-labelledby]` when there is no safe link) > `span.gf-qa-card__head` (icon, `span.gf-qa-card__n` "Q3", `span.gf-status-pill.gf-qa-card__word`), `span.gf-qa-card__q`, `span.gf-qa-card__a`, optional `span.gf-qa-card__source`.
- **Lanes:** `ul.gf-lanes[aria-label]` > `li.gf-lanes__row` > `div.gf-lanes__head` (`h3.gf-lanes__name`, `p.gf-lanes__repo`) and `ol.gf-lanes__steps[aria-labelledby]` > `li.gf-lanes__step.gf-st-<tone>` > `span.gf-lanes__arrow[aria-hidden]` (from the second step) and `span.gf-lanes__box` (`span.gf-lanes__caption`, `span.gf-lanes__text`, optional word pill). Steps wrap; under 560px the name sits above them.
- **Compact size:** `gf-compact` tightens padding and pills; QACard keeps a 24px target.

## Checklist (#158)
For pages without React, the markup `Checklist` renders: `details.gf-checklist[data-all="no"][open]` (add `gf-checklist--all-done`, `data-all="yes"` and drop `open` once every row is done) > `summary.gf-checklist__summary` (`span.gf-checklist__count` with a check icon and "N of N steps done", `span.gf-checklist__show` "Show the steps") and `ol.gf-checklist__list[aria-label]` > `li.gf-checklist__row` (`.is-done` when done) > `span.gf-checklist__num[aria-hidden]`, `span.gf-checklist__title`, `span.gf-status-pill.gf-checklist__badge.gf-st-<ok|neutral>`. The summary is hidden until every row is done; a page script must reopen the `details` when a row is unticked.

## Text and layout helpers
`gf-kicker` (small uppercase label), `gf-lead`, `gf-fine`, `gf-display` (serif), `gf-wrap` (centred page width), `gf-stack` (vertical gap), `gf-cluster` (wrapping row), `gf-tag-list` (wrapping row of tags, 20px gaps for removable tags), `gf-grid` (responsive columns, min 240px), `gf-visually-hidden`.

## Rules for new components
- Colours, sizes and timings only through tokens; tests reject raw hex, `rgb()` and unknown `var(--…)` names.
- Inside a `@layer`; `!important` only in the reduced-motion reset.
- 44px targets, visible focus, and an entry in the catalog; then `npm test` and `npm run smoke`.

## Default screen look (#301)
`gf-next-up`, `gf-flow-map`, `gf-item-label`, `gf-kind-icon` (with `gf-kind-<color>`), `gf-initials`, `gf-app-logo` and `gf-work-board` need no script. Add `gf-status-table-set--strong` to a `gf-status-table-set` for full-strength rows and pills, `gf-status-table__row--done` to a finished row, and `gf-status-pill--solid` to a single pill. Use the React components in [`@gemsforge/ui`](../../ui/docs/components.md#default-screen-look-301) for the full markup.
