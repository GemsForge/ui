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
One primary per view. Use `<a>` for navigation and `<button>` for actions. Disabled: `disabled` or `aria-disabled="true"`; say why nearby, since disabled text is exempt from contrast and harder to read.

## Card
```html
<article class="gf-card">
  <p class="gf-kicker">Service</p>
  <h3 class="gf-card__title">Workflow audit</h3>
  <p class="gf-card__body">…</p>
</article>
```
`gf-card--interactive` lifts on hover (for a card that is itself a link). `gf-card--featured` is the inverse card for the one item that should stand out.

## Inverse band
`<div class="gf-inverse">` gives a `--dark` block with `--on-dark` text, muted paragraphs and the on-dark focus ring. Buttons inside keep their own colours; use `gf-btn--ghost` for a secondary action.

## Badge
`gf-badge` plus `--accent`, `--ok`, `--warn`, `--danger` or `--info`. A badge is text, not a control: never the only way to show a state that needs action.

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
`gf-input` styles `input`, `select` and `textarea`. Always a visible `<label>`; tie hints and errors with `aria-describedby`; mark errors with `aria-invalid="true"` (the border thickens as well as turning red, so colour isn't the only cue). Checkbox or radio: `<label class="gf-check"><input type="checkbox"> Email me a copy</label>`.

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
For two to four mutually exclusive options that apply at once. Keep `aria-pressed` in step from script.

## Text and layout helpers
`gf-kicker` (small uppercase label), `gf-lead`, `gf-fine`, `gf-display` (serif), `gf-wrap` (centred page width), `gf-stack` (vertical gap), `gf-cluster` (wrapping row), `gf-grid` (responsive columns, min 240px), `gf-visually-hidden`.

## Rules for new components
- Colours, sizes and timings only through tokens; tests reject raw hex, `rgb()` and unknown `var(--…)` names.
- Inside a `@layer`; `!important` only in the reduced-motion reset.
- 44px targets, visible focus, and an entry in the catalog; then `npm test` and `npm run smoke`.
