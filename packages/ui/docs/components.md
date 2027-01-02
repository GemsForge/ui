# Base components

Six v0 components (GemsForge/ui#7): `Button`, `TextField`, `Card`, `Dialog`, `Tag` and `TagGroup`. They are React components written in TypeScript (`.tsx`, compiled by `tsc` to `dist/` with typings; see the package README). The interactive ones (Button, TextField, Dialog, TagGroup) are built on [React Aria Components](https://react-spectrum.adobe.com/react-aria/) (owner decision, 7 Dec 2026), which supplies press handling, focus management, keyboard behaviour and ARIA wiring; Card and Tag are plain markup. Each component exports its props type, such as `ButtonProps`. They render the class names in `@gemsforge/tokens/components.css`, so every colour, size and radius comes from the active theme. Switching from Wireframe to GemsForge or a client theme changes `data-theme` on `<html>` and nothing else.

Each component follows its contract in [`contracts/`](../contracts): props, states, ARIA, keyboard and motion. The tables below are a summary; the contract is the source.

## Setup

```js
import '@gemsforge/tokens/tokens.css';      // or one theme: @gemsforge/tokens/themes/espresso.css
import '@gemsforge/tokens/components.css';
import { Button, TextField, Card, Dialog, Tag, TagGroup } from '@gemsforge/ui';
```

## Button

```js
h(Button, { onPress: save }, 'Save changes');
h(Button, { variant: 'outline', tone: 'neutral', onPress: cancel }, 'Cancel');
h(Button, { tone: 'danger', loading: deleting }, 'Delete client');
h(Button, { href: '/work', variant: 'outline' }, 'See our work');
h(Button, { label: 'Close', startIcon: closeIcon });   // icon-only: label becomes the name
```

| Prop | Values |
|---|---|
| `variant` × `tone` | `solid` / `outline` / `ghost` × `primary` / `neutral` / `danger` |
| `size` | `md` (36px), `lg` (44px); on touch screens and phones 44px and 52px |
| `onPress` | React Aria press: click, tap, Enter or Space; ignored while `disabled` or `loading`. `onClick` still works |
| `loading` | React Aria's pending state: spinner, `aria-disabled` (not dimmed), stays focusable, a submit button stops submitting, and the change is announced; the spinner stops under reduced motion |
| `disabled` | Native `disabled` (skipped by Tab); presses ignored |
| `focusableWhenDisabled` | With `disabled`: `aria-disabled="true"` instead, stays a tab stop so nearby text or a tooltip can say why; presses ignored and it never submits. Passing `aria-disabled` yourself does the same |
| `href` | Renders a React Aria `Link` (`<a>`); `disabled` or `loading` then renders a plain `<a>` that drops the `href` (so no click, middle-click included, follows it) and sets `role="link"`, `aria-disabled` and `tabIndex=0` |
| `pressed` | Toggle button with `aria-pressed` |
| `type` | Defaults to `button`, so it never submits a form by accident |

Other attributes: React Aria passes through `id`, `data-*`, `aria-label`/`-labelledby`/`-describedby`/`-controls`/`-expanded`/`-haspopup`, `form`, `name`, `value`, event handlers, `style`, `dir`, `lang` and `hidden`. Others (such as `title`) are dropped: tie a reason to the button with `aria-describedby` instead.

## TextField

```js
h(TextField, { label: 'Email', kind: 'email', value, onChange: setValue, hint: 'For receipts', error });
```

- **Built on:** React Aria `TextField` with `Label`, `Input` or `TextArea`, `Text slot="description"` (the hint) and `FieldError` (the error).
- **Labels:** a visible `<label>` tied to the control. `showLabel: false` hides it visually but keeps it as the name.
- **Hint and error:** both are tied with `aria-describedby`. `error` also sets `aria-invalid` and is announced (`role="alert"`). React Aria uses native validation, so while `error` is set the browser also treats the field as invalid and a form won't submit: clear `error` when the value changes.
- **Kinds:** `text`, `number` (text input with a decimal keypad), `email`, `phone` (`tel`) and `url`. Each sets the right keyboard and autocomplete.
- **Other props:** `multiline` renders a textarea. `width` is `xs`, `short`, `medium` or `long`. `required` sets the native attribute and a visible `*`. `readOnly` keeps the field focusable and copyable.
- **onChange:** receives the value, not the event.

## Card

```js
h(Card, { title: 'Notifications', hint: 'Saved automatically' }, children);
h(Card, { variant: 'quiet', title: 'Advanced' }, children);
h(Card, { as: 'li', title: client.name, titleLevel: 3 }, children);
```

- **With a title:** renders a `<section>` named by its heading (`aria-labelledby`).
- **Without a title:** renders a plain `<div>`.
- **Heading level:** `titleLevel` (2–4) keeps the page outline correct.
- **Variants:** `raised` (default), `quiet` for secondary options, and `featured` (an inverse panel) for the one item that should stand out.

## Dialog

```js
const [open, setOpen] = useState(false);
h(Dialog, {
  open, onClose: () => setOpen(false), tone: 'danger',
  title: 'Delete this client?', description: "This can't be undone.",
  actions: [
    h(Button, { key: 'cancel', variant: 'outline', tone: 'neutral', onPress: () => setOpen(false) }, 'Cancel'),
    h(Button, { key: 'delete', tone: 'danger', onPress: remove }, 'Delete client'),
  ],
});
```

Built on React Aria `ModalOverlay`, `Modal`, `Dialog` and `Heading`, rendered in a portal at the end of `<body>`:
- **The page behind:** React Aria hides it from assistive technology (`aria-hidden`) and the `gf-dialog-overlay` backdrop covers it. Tab and Shift+Tab stay inside the dialog and wrap.
- **Escape and a press outside:** close the dialog through `onClose`, when it is dismissible. The component stays controlled: the parent sets `open` to false.
- **Focus on open:** goes to `initialFocus`; without it React Aria focuses the dialog itself, so screen readers read the title and description first and Tab then reaches the first control.
- **Close button:** named by `closeLabel` (default "Close"); translate it with the page.
- **Focus on close:** React Aria returns it to the element that had it before the dialog opened.
- **The title:** it is the accessible name (`aria-labelledby`), and `description` is tied with `aria-describedby`.
- **Non-dismissible:** `dismissible: false` hides the close button and ignores Escape and presses outside. Use it only while an action runs.
- **Width:** `sm`, `md` or `lg`. The dialog always fits a phone.

## Tag

```js
h(Tag, { tone: 'ok' }, 'Paid');
```

- **Static:** a tag is text (`<span>`), never a control. Tones: `neutral`, `accent`, `ok`, `warn`, `danger` and `info`.
- **Removable or selectable:** use `TagGroup`. `Tag` no longer has `onRemove`, `removeLabel` or `disabled`.

## TagGroup

```js
const [filters, setFilters] = useState([{ id: 'open', label: 'Open' }, { id: 'paid', label: 'Paid' }]);
h(TagGroup, {
  label: 'Active filters', tone: 'accent', items: filters,
  onRemove: (keys) => setFilters((list) => list.filter((f) => !keys.has(f.id))),
});
h(TagGroup, { label: 'Kinds', selectionMode: 'multiple', selectedKeys, onSelectionChange: setSelectedKeys, items: kinds });
```

Built on React Aria `TagGroup`, `TagList` and `Tag`:
- **Keyboard:** the group is one tab stop. Arrow keys move between tags, Home and End jump to the ends. With `onRemove`, Delete or Backspace removes the focused tag and focus moves to the next one; with `selectionMode`, Space or Enter selects.
- **Remove button:** each removable tag has a × button (`slot="remove"`) named "Remove ‹tag›" (`removeLabel` sets the first word; translate it). It is not a tab stop, so the group stays one: keyboard users press Delete or Backspace. The tag looks 24px tall, but the button's hit area covers the whole tag and reaches at least 44px each way (10px past it); the `gf-tag-list` 20px gaps keep neighbours' areas apart. In a selectable group the tag itself is the 44px target and the × gets its own 44px area.
- **Items:** `{ id, label, textValue?, tone? }`. A label that is not a string or number needs `textValue`, or the tag is named by its id and a development warning is logged.
- **Disabled tags:** `disabledKeys` dims them; they can't be removed or selected.
- **Last tag removed:** move focus to the control that adds filters.

## Breadcrumb

```js
h(Breadcrumb, { items: [{ href: '/studio', label: 'Studio' }, { href: '/studio/content', label: 'Content' }, { label: 'Pages' }] });
```

- **Where it goes:** above the page title (GemsForge/ui#189), for an app with nested pages. A top-level page needs none.
- **Current page:** the last item. It is marked with `aria-current="page"` and is never a link.
- **A level with no page of its own:** leave out its `href` and it shows as plain text.
- **Long trails:** they wrap on a phone; nothing is hidden.
- **Client router:** `renderLink: (props) => h(Link, props)`. It works from a server component too, because `Breadcrumb` renders on the server.
- **Dark surfaces:** inside `.gf-inverse` or a featured card the on-dark colours apply.

## SegmentedToggle

```js
const [period, setPeriod] = useState('week');
h(SegmentedToggle, {
  label: 'Insights period', value: period, onChange: setPeriod,
  options: [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }],
});
```

- **When:** two to four short, exclusive choices that apply at once (GemsForge/ui#227). For more, use a select.
- **Value:** the app holds it. In TypeScript, `onChange` gets the same type as the option values.
- **Pressing the chosen option:** it stays chosen and `onChange` runs again. `ModeSwitch` uses this to save a default the user picks.
- **Keyboard:** each option is a tab stop; Enter or Space chooses it.
- **Region it changes:** pass that region's id as `controls`.
- **In a `gf-stack`:** wrap it in a `<div>`, or the stack stretches its border across the full width.

## IconButton

```js
h(IconButton, { icon: trashIcon, label: 'Move to trash', tone: 'danger', onPress: moveToTrash });
h(IconButton, { icon: copyIcon, label: 'Copy', variant: 'quiet', onPress: copy });   // no border, for a button that repeats
```

- **When:** a well-known icon, or little room (GemsForge/ui#239). Otherwise use `Button` with text.
- **Name:** `label` is required. It is read out, and shows in a tooltip on hover and keyboard focus. Touch screens show no tooltip.
- **Icon:** pass your own, 18 to 20px, drawn in `currentColor`. The library has no icon set.
- **Not available:** `disabled` keeps the button focusable, so its name can still be read; presses do nothing.
- **Theme:** the tooltip opens in the nearest element with `data-theme` or `data-mode`, otherwise in the page's body. If you theme part of a page with your own CSS variables only, add `data-gf-portal` to that element.

## Workspace, EditSurface and EditableText

```js
const [section, setSection] = useState('page');
h(Workspace, { label: 'Booking sections', sections: [{ value: 'page', label: 'Booking page' }, { value: 'hours', label: 'Hours' }], value: section, onChange: setSection },
  section === 'page'
    ? h(EditSurface, { title: 'Booking page', status: changed ? 'Unsaved changes' : 'Saved', actions: h(Button, { onPress: publish }, 'Publish') },
        h(EditableText, { as: 'h3', label: 'Heading', value: draft.heading, onChange: (heading) => setDraft({ ...draft, heading }) }))
    : h(HoursForm));
```

- **When:** a utility page such as booking, emails or settings (GemsForge/ui#292). Use one pattern per section: an `EditSurface` for what people will see, or a short form for what they won't.
- **Narrow frame:** the menu moves above the content when the workspace itself is under 640px wide, so it also fits beside a sidebar.
- **Icons:** optional. On a narrow frame they sit over their labels, so a long menu stays short.
- **Sticky header:** set `--gf-workspace-top` on the workspace to the header's height.
- **Badge:** a few words, such as "1 to fix", shown after a section's name.
- **Saving:** the app holds every value and decides when to save. `status` is read out when it changes.
- **Plain text only:** pasted formatting is dropped. Enter does nothing unless `multiline` is set. Escape puts back the text from when it got focus.
- **A button's words:** put the button's class on `EditableText`. Never put it inside a real button or link.
- **Limits:** cut the value in `onChange` and the text follows, because it always shows what the app holds.

## Moving the tax client admin to these components

The tax client admin (`GemsForge-LLC/tax-client-platform`, `admin/components/ui`) is the seed set. It keeps its client theme (`espresso`, `ivory` or `onyx`) and swaps imports one component at a time:

| Tax client admin | `@gemsforge/ui` |
|---|---|
| `Button variant="primary"` | `Button` (solid primary) |
| `Button` (default) | `Button variant="outline" tone="neutral"` |
| `Button variant="dark"` | `Button tone="neutral"` (solid neutral) |
| `Button variant="ghost"` | `Button variant="ghost"` |
| `Button variant="link"` | A plain link (`<a>`), or `Button variant="ghost"` for an action |
| `Button tone="danger"` | `tone="danger"`, with the variant as above |
| `Button size="small"`, `fullWidth`, `loading`, `icon` | No small size (36px minimum, 44px on touch); `fullWidth`, `loading`, `startIcon` |
| `IconButton icon="trash"` | `IconButton icon={<svg … />}`: pass the icon itself; 36px with a mouse, 44px on touch and phones |
| `TextField hideLabel`, `onChange(value)` | `showLabel={false}`, `onChange(value)` (same signature) |
| `Card title hint lead quiet` | Same props; `quiet` becomes `variant="quiet"` |
| `Badge tone="new" / "contacted" / "closed"` | `Tag tone="info"` / `"accent"` / `"neutral"` (map to taste) |
| `Chip onRemove` (named "Remove filter …") | `TagGroup label="Active filters" items onRemove` (removeLabel "Remove filter") |
| `useConfirm` (the browser's `confirm()`) | `Dialog tone="danger"` with Cancel and the action |

## Checks

- `npm run check` validates every contract and requires one per component folder.
- `test/components.test.mjs` (jsdom) covers each contract's markup, ARIA, presses (click, Enter, Space), controlled values, dialog focus, Escape and focus return, and TagGroup arrow keys and Delete, driving React Aria with the events it listens for (`test/dom.mjs` sets up jsdom before React Aria loads). It also checks that every class a component renders exists in `components.css`.
- Before a PR, a browser pass covers what jsdom can't (see the PR for each run):
  - axe in every theme and mode at 1280px and 390px
  - 44px targets
  - Tab staying inside the open dialog
  - TagGroup arrow keys, Delete, and the remove hit areas not landing on a neighbour
  - Escape and focus return
  - the spinner stopping under reduced motion

## GemsForge variants (#8)

These are opt-in signature pieces in the G1 "restrained spa" style: soft rounded surfaces, warm neutrals, and gem colours only in the small prism mark and thin accents. No panel is gem-shaped. Each variant extends a base contract and keeps that base's accessibility. All three are static, so reduced motion changes nothing. In the Wireframe theme the gem colours turn grey automatically.

| Component | Extends | Use |
|---|---|---|
| `PrismMark` | `Icon` | The small gem beside a product name or page title. Decorative (`aria-hidden`) unless `label` is set. `size` sets the width, and the height follows the 1.28 facet ratio |
| `GlowCard` | `Card` | A card with the soft accent glow. `accent` adds the thin prism rule along the top. Use a few per view |
| `BannerHeader` | `Card` | Compact page introduction with: prism mark, title, thin prism rule, one-line `lead`, `actions`, and decorative `art` (hidden on screens under 600px). Pass `titleLevel: 1` when it holds the page title. Like `Card`, it is a `<section>` named by its title, or a plain `<div>` with no heading when there is no title. `variant: 'featured'` is the **forest band** (signature S3, #66; layout B4, owner pick): full width, square, on `--dark`, with no glow, a `kicker` carrying the gem above a large Georgia title, no prism rule, and filled or outlined primary and neutral actions shown as the light button (ghost, secondary and danger keep their look). A band with no `kicker` text hides the gem-only row from screen readers. In an app pass it to `AppShell`'s `banner` so it runs edge to edge. `kicker` (any variant) is a short uppercase label above the title |

```js
h(BannerHeader, { title: 'Journal', titleLevel: 1, lead: 'Your entries this week.', actions: h(Button, null, 'New entry') });
h(GlowCard, { title: 'This month', accent: true }, '12 entries');
h(PrismMark, { size: 24 });
```

`Icon` is the base for decorative graphics. It is hidden from assistive technology unless `label` names it, in which case it becomes `role="img"`.

The prism hues are the `--prism-*` tokens (orchid, tide, leaf, sun, rose), taken from the approved G1 sample in GemsForge/dev-wiki-api `design/gem-style-picker.html`. They are decoration only: never text, never a fill behind text, and never status. `test/variants.test.mjs` fails if any other rule in `components.css` uses them.

## Dashboard parts (#98)

**Where they came from:** the "AI Workspace Jobs and Roles" dashboard, where the map's boxes and links and the renewal dates were set by hand in the page. Here they are data-driven: the page passes plain data and the component draws it. Both use the dashboard kit's status trio (`gemsforge-visuals` skill): **ok** green, check, solid line; **watch** amber, eye, dashed line; **broken** coral, unlink, dotted line. Colour is never the only signal.

| Component | Use |
|---|---|
| `ProcessMap` | A column map of boxes (`nodes`) joined by status lines (`links`). Choosing a box lights its whole path upstream and downstream (`processMapReach`) and fills the detail panel: status, `times`, `details`, "Connected to" chips and an optional `href`. Each box is a toggle button (`aria-pressed`); Escape clears the choice; the panel is `aria-live="polite"`. `statusLabels` renames the three statuses for the page (for example "Always current"). `highlight` lights a path without opening the panel; `selected`/`onSelectedChange` make it controlled. Under 760px wide the columns stack and the lines hide; the panel and chips still show the connections |
| `RenewalCountdown` | A card counting down to a renewal `date` (`YYYY-MM-DD`, read in `timeZone`, default America/New_York). Status: more than `thresholds.watch` days (21) is ok, more than `thresholds.broken` (7) is watch, then broken; no date, or a date that doesn't exist on the calendar (such as 2027-02-30), is "Date needed", and a past date is "Check the date". The Save button refuses an empty or impossible date with an error tied to the field. `goal: 'cancel'` adds "Cancel by" the day before. `onDateChange` shows a labelled date field with a Save button; `dateError` shows the page's own error there |

```js
h(ProcessMap, { label: 'Where the rules go', columns, nodes, links, statusLabels: { ok: 'Always current' } });
h(RenewalCountdown, { name: 'Claude Max', date: '2027-01-06', estimated: true, manageHref: billingUrl });
```

**Helpers:** `processMapReach(links, id)`, `isCalendarDate(value)`, `renewalStatus(date, today, thresholds)`, `todayIn(timeZone)` and `formatRenewalDate(date)` are exported for pages that need the same answers outside the components. **Data:** the stories use synthetic data from `stories/dashboardSample.ts`; real dashboards pass their own.

## Dashboard kit parts (#120)

**Where they came from:** the dashboard kit in GemsForge/platform (`skills/gemsforge-visuals/dashboard/`, catalog `components.json`). Each kit helper now has a component with the same job, so a React page and a single-file dashboard look alike. All of them use the status trio above.

| Kit helper | Component | Use |
|---|---|---|
| `GF.header` | `BannerHeader` (`variant: 'featured'`) | The forest band with the page title; put tiles and the key inside it |
| `GF.tile`, `GF.big` | `StatTile` | One number and its label. `variant: 'tile'` (icon square) or `'plain'` (large number, optional `note`); `tone` colours it. Wrap several in `.gf-stat-grid` |
| `GF.key` | `StatusKey` | Each status's icon, word, meaning and line style; `labels` renames them for the page |
| `GF.pill` | `StatusPill` | One status as icon and word. An unknown status shows as watch |
| `GF.time`, `GF.next` | `TimeBadge` | `variant: 'time'` wraps a time of day; `'countdown'` shows a name and `hours` until it runs ("Not scheduled" without a time ahead) |
| `GF.who` | `WhoTag` | Who takes the next step: `tone: 'you'` or `'agent'` |
| `GF.heading` | `SectionHeading` | Icon badge, heading (`level`, `id`) and one line under it |
| `GF.nav` | `SectionNav` | Plain anchors to section ids; sticky above 900px, sideways scroll on phones, `--target-min` targets. Unsafe ids are left out |
| `GF.card` | `StatusCard` | A card whose border carries the status, with optional `pill`, text, up to three `facts`, `note`, `time` and `who` |
| `GF.steps` | `StepList` | A numbered list; `you: true` marks the reader's step |
| `GF.bars` | `BarList` | Bars on one scale with each value written out; needs a `label` |
| `GF.day` | `DayTimeline` | Lanes on a 24-hour axis with a "now" marker; times are always present as text |
| (new, #131) | `DayRail` | One day as a planner column: hours down the side, each event a block from start to end (`tone` ok, watch, broken or agent) and a "now" line |
| (new, #131) | `StageBoard` | One row per project with story counts at each stage; `tone` watch (waiting on you, dashed) or broken (stuck, dotted), read as words too |
| `GF.clock`, `GF.dur`, `GF.nowET`, `day().next` | `formatClock`, `formatDuration`, `nowIn`, `nextRuns` | Pure helpers |

**Example:** countdowns for the next run of each lane, then the timeline.

```js
const now = nowIn('America/New_York');
nextRuns(lanes, now).map((run) => h(TimeBadge, { variant: 'countdown', hours: run.hours, tone: run.status }, run.name));
h(DayTimeline, { lanes, label: 'When each task runs' });
```

**Not included:** a footer component (use `.gf-inverse` on a `footer`). The whole page is the Storybook story **Dashboard / Kit parts / Whole Page**.

## Project notebook parts (#149)

**Why:** every project notebook view is built from these and the kit parts above, so notebooks stop drifting into hand-made look-alikes. They add a fourth tone, `neutral` (plain border, no tint, for "Proposed"), to the status trio; every tone also shows a word. The whole page is the Storybook story **Dashboard / Notebook parts / Project Notebook**; plain HTML markup is in the [tokens component guide](../../tokens/docs/components.md#project-notebook-parts-149).

| Component | Use |
|---|---|
| `StatusTable` | Rows to compare. A row's `tone` tints it and draws a 4px left border (solid, dashed, dotted, plain) and its word shows in the bold row header (`rowWords: 'hidden'` when a pill already shows it). Optional `groups` (dark band with a count), `num` columns whose cells take their own `tone`, `pill` and `definition` cells, `showKey`. Scrolls sideways in its own box, with a "Swipe sideways to see all" hint on narrow screens |
| `SlotTree` | A project's parts: `root`, 2 to 4 `branches`, slot chips with `tone` (default words Chosen, Open, Blocked, Proposed) and `chosen` in a tooltip. `--target-min` chips; stacks on a phone |
| `Term` | A dotted-underlined word with a definition tooltip and optional `example`; hover, focus or tap shows it, Escape hides it, it flips upward near the bottom of the window and is never clipped by a scrolling table |

**Example:** a grouped slot table.

```js
h(StatusTable, { caption: 'Slots', rowHeader: 'Slot', columns: [{ label: 'Chosen' }, { label: 'Open items', num: true }],
  groups: [{ name: 'Build', rows: [{ header: 'Search', tone: 'watch', cells: ['Undecided', { value: 2, tone: 'watch' }] }] }] });
```

**Compact size.** `StatusTable`, `SlotTree`, `Term`, `StatusPill`, `StatTile` and `StatusCard` take `density="compact"`, which adds `gf-compact`: the dense notebook size (14px text, one-line chips, 24px targets, the WCAG 2.2 AA minimum). Or put `gf-compact` on a container to make a whole page compact. Keep the default 44px size for touch-first screens.

## Dashboard cards (#151)

**Why:** the dashboard formula's meter, recap, question and lane cards were hand-built on every dashboard. These four parts replace them. Every tone shows a word (and an icon where the part has one) as well as colour and line style. The whole page is the Storybook story **Dashboard / Cards / Whole Dashboard**; plain HTML markup is in the [tokens component guide](../../tokens/docs/components.md#dashboard-cards-151).

| Component | Use |
|---|---|
| `MeterCard` | How full a limit is: `name`, `used`, `total`, `state` (`ok`, `near`, `at`), optional `note` and `unit` (default "slot"). Shows "3 of 5 used", a bar and "2 slots free", "Near limit: 1 slot left" or "At limit: no free slot" with a check, alert or x icon |
| `Recap` | `done`, `blocked` and `followUps` columns with a count in each heading. Items: `lead`, optional `link` (only http and https become links) and `date` (YYYY-MM-DD, shown "18 Dec 2026"). An empty column says "None." |
| `QACard` / `QAGrid` | A question card that is one link (`href`, http or https only; otherwise a plain card): an icon and "Q`n`", `question`, `answer`, a `tone` word (`ok` Answered, `todo` To do, `flag` Flagged) and `source`. `QAGrid` lists cards in a wrapping grid |
| `Lanes` | One row per lane: `lane`, a small `repo` line and `steps` joined by arrows. Each step: `caption`, `text`, optional `link` and `tone` (with `word`). Wraps on a phone, never scrolls sideways |

**Example:** a meter and a recap.

```js
h(MeterCard, { name: 'Agent seats', used: 4, total: 5, state: 'near' }); // "Near limit: 1 slot left"
h(Recap, { done: [{ lead: 'Shipped search', link: 'https://example.com/pull/12', date: '2026-12-16' }] });
```

**Helpers:** `formatDayFirst('2026-12-18')` gives "18 Dec 2026"; `safeHref(url)` returns the URL only when it is http or https. **Compact size:** every card takes `density="compact"` (or `gf-compact` on a container); `QACard` keeps a 24px target there and 44px by default.

## Checklist (#158)

**Why:** pages with setup steps hand-built a numbered list that folds once it's finished (first in GemsForge/platform#294). `Checklist` is that pattern. Storybook: **Components / Checklist**; plain HTML in the [tokens component guide](../../tokens/docs/components.md#checklist-158).

| Prop | Use |
|---|---|
| `items` | Rows in order: `title` (any node, so a link or button fits), `done`, optional `status` word |
| `label`, `noun` | List name, and the folded line's noun: "4 of 4 `noun` done" (default "steps") |
| `showLabel`, `hideLabel`, `doneWord`, `todoWord` | Words; defaults "Show the steps", "Hide the steps", "Done", "To do" |
| `defaultOpen`, `density` | Start open when all done; `compact` for a 24px summary target |

**Behaviour:** a native `details`. While any row is open the list shows and the summary is hidden. When every row is done it folds to one line; a click, Enter or Space opens it. If focus was inside the list when it folded, it moves to that line (#171); focus elsewhere on the page doesn't move. Setting a row back to `done: false` opens it again.

**Example:**

```js
h(Checklist, { label: 'Setup steps', noun: 'setup steps', items: [{ title: 'Install', done: true }, { title: 'Sign in', done: true }] });
// "2 of 2 setup steps done · Show the steps"
```

## Default screen look (#301)

**Why:** every app screen starts from the owner's picks of 1 Jan 2027 (`design/DESIGN-BRIEF.md`, section 6), so nobody has to ask for an easy-to-scan screen. The whole screen to copy is the Storybook story **Screens / WorkToday**.

| Pick | Part |
|---|---|
| **What needs you** | `NextUp`: `title`, one sentence, one `action`, then `counts` (`value`, `label`, optional `status`) |
| **Grouped table, strong color** | `StatusTable` with `groups` (each with a `tone`) and `emphasis="strong"`: each group's name is a solid status label and its rows are tinted. `done: true` on a row turns it gray and strikes its name |
| **Board button** | `SegmentedToggle` beside the table, and `WorkBoard` with the same `columns` and `groups`. Use it when the work moves through stages |
| **Icons** | `KindIcon`: for a heading or a flow map step, not a table cell or a card. An `icon` and a `color` (`blue`, `purple`, `orange`, `mint`, `gold`, `gray`). Colors never mean a status |
| **Logos** | `AppLogo`: `app` is a built-in app such as `gmail`; any other value shows as a word. Its name is in the tooltip and read aloud |
| **Initials** | `Initials`: `name`, for a person where the name doesn't fit. Where it does, `ItemLabel` shows the name over one short `note` |
| **Flow map** | `FlowMap`: three to five `steps` (`title`, `icon`, `color`, `who`, `you`). It turns into a column in a narrow frame |

**Example:** one row.

```js
h(StatusTable, {
  caption: 'Work', rowHeader: 'Client', emphasis: 'strong', rowWords: 'hidden', columns: [{ label: 'Status' }, { label: 'Came from' }],
  rows: [{
    header: h(ItemLabel, { note: 'Call back' }, 'Jordan Ellis'),
    tone: 'broken', cells: [{ value: 'Late', pill: 'broken' }, h(AppLogo, { app: 'gmail' })],
  }],
});
```

**Icon or text, not both:** in a table or board each thing is a picture or a word. An app is its logo; people, kinds and statuses are words. Strong status labels have no icon. On a board card, a column with `cardLabel: false` hides its label when the value speaks for itself.

**Say it once:** a status shows in one place. Groups named by status need no status column, and `NextUp` needs no `counts` above them. A cell adds only what's new, such as "Late, Jan 4".

**Words stay:** every status keeps its word, and a logo or initials badge reads as its full name.

**Logos belong to their owners:** use one only to name the app a thing came from or connects to. They come from simple-icons 13 (CC0) and keep their own colors in every theme. `StatusPill` also takes `fill="solid"` on its own.
