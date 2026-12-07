# Base components

Five v0 components (GemsForge/ui#7): `Button`, `TextField`, `Card`, `Dialog` and `Tag`. They are React components written in TypeScript (`.tsx`, compiled by `tsc` to `dist/` with typings; see the package README) with no primitive library. Each component exports its props type, such as `ButtonProps`. They render the class names in `@gemsforge/tokens/components.css`, so every colour, size and radius comes from the active theme. Switching from Wireframe to GemsForge or a client theme changes `data-theme` on `<html>` and nothing else.

Each component follows its contract in [`contracts/`](../contracts): props, states, ARIA, keyboard and motion. The tables below are a summary; the contract is the source.

## Setup

```js
import '@gemsforge/tokens/tokens.css';      // or one theme: @gemsforge/tokens/themes/espresso.css
import '@gemsforge/tokens/components.css';
import { Button, TextField, Card, Dialog, Tag } from '@gemsforge/ui';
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
| `size` | `md` (44px), `lg` (52px) |
| `onPress` | Click, Enter or Space; ignored while `disabled` or `loading` |
| `loading` | Spinner, `aria-busy`, stays focusable; the spinner stops under reduced motion |
| `disabled` | Native `disabled` (skipped by Tab); presses ignored |
| `focusableWhenDisabled` | With `disabled`: `aria-disabled="true"` instead, stays a tab stop so nearby text or a tooltip can say why; presses ignored. Passing `aria-disabled` yourself does the same |
| `href` | Renders `<a>`; `disabled` or `loading` then drops the `href` (so no click, middle-click included, follows it) and sets `role="link"`, `aria-disabled` and `tabIndex=0` |
| `pressed` | Toggle button with `aria-pressed` |
| `type` | Defaults to `button`, so it never submits a form by accident |

## TextField

```js
h(TextField, { label: 'Email', kind: 'email', value, onChange: setValue, hint: 'For receipts', error });
```

- **Labels:** a visible `<label>` tied to the control. `showLabel: false` hides it visually but keeps it as the name.
- **Hint and error:** both are tied with `aria-describedby`. `error` also sets `aria-invalid` and is announced (`role="alert"`).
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

Built on the native `<dialog>` element, opened with `showModal()`:
- **The page behind:** it is inert and gets a backdrop. Tab moves only between the dialog's controls and the browser's own controls.
- **Escape:** closes the dialog through `onClose`. The component stays controlled: the parent sets `open` to false.
- **Focus on open:** goes to `initialFocus`, or else to the first control in the body or the actions, then the close button, then the dialog itself.
- **Close button:** named by `closeLabel` (default "Close"); translate it with the page.
- **Focus on close:** returns to the element that had it before the dialog opened.
- **The title:** it is the accessible name (`aria-labelledby`), and `description` is tied with `aria-describedby`.
- **Non-dismissible:** `dismissible: false` hides the close button and ignores Escape. Use it only while an action runs.
- **Width:** `sm`, `md` or `lg`. The dialog always fits a phone.

## Tag

```js
h(Tag, { tone: 'ok' }, 'Paid');
h('div', { className: 'gf-tag-list' },
  h(Tag, { tone: 'accent', onRemove: () => clearFilter('open'), removeLabel: 'Remove filter Open' }, 'Open'),
  h(Tag, { tone: 'accent', onRemove: () => clearFilter('paid'), removeLabel: 'Remove filter Paid' }, 'Paid'),
);
```

- **Plain:** a plain tag is text (`<span>`).
- **Removable:** with `onRemove` it becomes a button named "Remove ‹text›" by default (when the text is a string or number; otherwise set `removeLabel`). The tag looks 24px tall, but its hit area is at least 44px each way and reaches 10px past the tag, so put removable tags in a `gf-tag-list` (20px gaps) or space them at least 20px apart; closer, a press can land on the neighbouring tag.
- **Disabled:** pass `disabled` to a removable tag; it dims and ignores presses.
- **Tones:** `neutral`, `accent`, `ok`, `warn`, `danger` and `info`.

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
| `Button size="small"`, `fullWidth`, `loading`, `icon` | No small size (44px minimum); `fullWidth`, `loading`, `startIcon` |
| `TextField hideLabel`, `onChange(value)` | `showLabel={false}`, `onChange(value)` (same signature) |
| `Card title hint lead quiet` | Same props; `quiet` becomes `variant="quiet"` |
| `Badge tone="new" / "contacted" / "closed"` | `Tag tone="info"` / `"accent"` / `"neutral"` (map to taste) |
| `Chip onRemove` (named "Remove filter …") | `Tag onRemove removeLabel="Remove filter …"` |
| `useConfirm` (the browser's `confirm()`) | `Dialog tone="danger"` with Cancel and the action |

## Checks

- `npm run check` validates every contract and requires one per component folder.
- `test/components.test.mjs` (jsdom) covers each contract's markup, ARIA, presses, controlled values and dialog focus. It also checks that every class a component renders exists in `components.css`.
- Before a PR, a browser pass covers what jsdom can't (see the PR for each run):
  - axe in every theme and mode at 1280px and 390px
  - 44px targets
  - Tab staying inside the open dialog
  - Escape and focus return
  - the spinner stopping under reduced motion

## GemsForge variants (#8)

These are opt-in signature pieces in the G1 "restrained spa" style: soft rounded surfaces, warm neutrals, and gem colours only in the small prism mark and thin accents. No panel is gem-shaped. Each variant extends a base contract and keeps that base's accessibility. All three are static, so reduced motion changes nothing. In the Wireframe theme the gem colours turn grey automatically.

| Component | Extends | Use |
|---|---|---|
| `PrismMark` | `Icon` | The small gem beside a product name or page title. Decorative (`aria-hidden`) unless `label` is set. `size` sets the width, and the height follows the 1.28 facet ratio |
| `GlowCard` | `Card` | A card with the soft accent glow. `accent` adds the thin prism rule along the top. Use a few per view |
| `BannerHeader` | `Card` | Compact page introduction with: prism mark, title, thin prism rule, one-line `lead`, `actions`, and decorative `art` (hidden on screens under 600px). Pass `titleLevel: 1` when it holds the page title. Like `Card`, it is a `<section>` named by its title, or a plain `<div>` with no heading when there is no title |

```js
h(BannerHeader, { title: 'Journal', titleLevel: 1, lead: 'Your entries this week.', actions: h(Button, null, 'New entry') });
h(GlowCard, { title: 'This month', accent: true }, '12 entries');
h(PrismMark, { size: 24 });
```

`Icon` is the base for decorative graphics. It is hidden from assistive technology unless `label` names it, in which case it becomes `role="img"`.

The prism hues are the `--prism-*` tokens (orchid, tide, leaf, sun, rose), taken from the approved G1 sample in GemsForge/dev-wiki-api `design/gem-style-picker.html`. They are decoration only: never text, never a fill behind text, and never status. `test/variants.test.mjs` fails if any other rule in `components.css` uses them.
