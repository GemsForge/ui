# Layout templates

GemsForge/ui#10. New screens start from a decided structure. Every template comes from `@gemsforge/ui` and is styled by `@gemsforge/tokens/components.css`. Widths come from `--layout-*` tokens, spacing from `--space-*`, and the one breakpoint is 900px (`--bp-md`). Media queries can't read custom properties, so the CSS repeats 900px, and a test checks it against the token.

| Template | Kind | Structure |
|---|---|---|
| `AppShell` | Frame (component, with a [contract](../contracts/AppShell.contract.json)) | Skip link, header (`banner`: brand and actions), one `nav` ("Main") and `main#main`. The sections variant (#130) adds grouped navigation, a page-actions slot and a phone menu drawer; see [AppShell with many sections](#appshell-with-many-sections) |
| `DashboardLayout` | Inside `AppShell` | `PageHeader` (the page's h1, lead and actions), a row of key figures, then panels in a responsive grid |
| `ListDetailLayout` | Inside `AppShell` | The list beside the chosen item (list at least `--layout-side`, detail twice as wide). Below 900px one pane shows at a time: `showDetail` picks which, and `back` is shown above the detail |
| `FocusLayout` | Inside `AppShell` | `PageHeader`, then one main object with a slim rail (an `aside` named by `railLabel`). From 900px the rail sits beside it (main twice as wide, rail at least `--layout-side`); on a phone it moves below. Added for the devwiki wireframes (#17): one thing leads the page |
| `SettingsLayout` | Inside `AppShell` (with a [contract](../contracts/SettingsLayout.contract.json)) | The page h1, a "Settings sections" `nav` beside the content (content no wider than `--layout-measure`); the sections move on top on a phone |
| `AuthLayout` | Whole page | Skip link, header (brand), `main` with one panel `--layout-narrow` wide, optional `footer`. Use it with `SignInForm` or `SignUpForm` from the [form kit](forms.md) |
| `FirstRunLayout` | Whole page | Skip link, header, "Step 2 of 4" with the step list (`aria-current="step"`), then one step's content and its buttons. On a phone only the current step's name shows; the others stay readable by screen readers |

`PageHeader` is exported too, for pages that need only a title row.

## AppShell banner

`banner` (optional, #66) puts a full-width band at the top of `main`: the forest band, `BannerHeader` with `variant: 'featured'` and `titleLevel: 1`, holding the page title. It cancels `main`'s padding, so the band runs edge to edge beside the sidebar (and full width above the phone tab bar), and lines its content up with the page below. The layout under it then has no title of its own. In a screen contract it is the frame's `banner` region.

```js
h(AppShell, { brand, nav, banner: h(BannerHeader, { variant: 'featured', kicker: 'Workspace', title: 'Items', titleLevel: 1, actions: h(Button, { variant: 'outline' }, 'New item') }) }, h(ListDetailLayout, { list, detail }));
```

## AppShell navigation

The same `nav` is a sidebar (`--layout-side` wide) from 900px, and a tab bar fixed to the bottom below that. One set of markup means the focus order is the same at every width:

1. Skip link
2. Header brand, then actions
3. Navigation links
4. The page

Keep to five destinations so the tab bar fits a phone. Mark the current page with `current: true`, which sets `aria-current="page"`. For a client router, pass `renderLink={(props) => <Link {...props} />}`.

`main` has `tabindex="-1"`, so the skip link moves focus into it. It shows no outline, because it is a container, not a control. The page's own content has room at the bottom, so nothing sits under the tab bar.

## App size: the page stays still

With `data-size="app"` on `<html>` ([token guide](../../tokens/docs/tokens.md#app-size), #289), `AppShell` fills the window from 900px wide. The header stays in view, and the navigation and `main` each scroll inside themselves. `FocusLayout` keeps its rail in view. Phones and windows under 481px tall scroll as a normal page.

**When the page changes:** the window no longer scrolls, so a router that resets the window leaves `main` where it was. Reset it yourself:

```js
document.getElementById('main')?.scrollTo(0, 0);
```

## AppShell with many sections

GemsForge/ui#130. For an app with more than five destinations, such as a studio with a dozen sections in groups. Pass groups to `nav`, and `AppShell` uses the **sections variant** (set `variant` to choose it yourself).

- **Grouped navigation:** each group is a heading and its links (`role="group"`, named by the heading). From 900px it is the sidebar, which scrolls on its own under the top bar.
- **Phone menu drawer:** below 900px there is no tab bar. A **Menu** button at the start of the top bar opens the navigation as a drawer over a scrim, with focus on its close button (owner decision, 23 Dec 2026, #130: chosen over a "More" sheet and a select-style menu).
  - **Closes with:** Escape or the close button (focus returns to Menu), a link, the scrim, or tabbing out of the drawer.
  - **State:** the Menu button has `aria-expanded` and `aria-controls`.
- **Sticky top bar with page actions:** the header sticks to the top. A page renders its own actions anywhere inside `main` with `AppShellActions`; they portal into the top bar, before the app-wide `actions`, and stay visible while the page scrolls.
- **Full screen (either variant):** `fullScreenToggle` shows a **Full screen** toggle button (`aria-pressed`) at the end of the header. It hides the navigation and gives `main` the whole width; the toggle or Escape brings it back. Control it with `fullScreen` and `onFullScreenChange`, or start it with `defaultFullScreen`. Escape that something inside already handled, such as a dialog, leaves full screen on.

**Example:**

```tsx
const nav = [
  { label: 'Content', items: [{ href: '/pages', label: 'Pages', current: true }, { href: '/posts', label: 'Posts' }] },
  { label: 'People', items: [{ href: '/clients', label: 'Clients' }, { href: '/leads', label: 'Leads' }] },
];

<AppShell brand={<a href="/">Studio</a>} nav={nav} fullScreenToggle actions={<AccountMenu />}>
  <PagesScreen />
</AppShell>;

function PagesScreen() {
  return (
    <DashboardLayout title="Pages">
      <AppShellActions>
        <Button variant="outline">History</Button>
        <Button>Publish</Button>
      </AppShellActions>
      …
    </DashboardLayout>
  );
}
```

`AppShellActions` renders nothing in a server render; the actions appear once the page mounts.

## Verification

- `test/layouts.test.mjs` (jsdom, on the built package) covers:
  - skip link first
  - landmark and DOM order
  - a single navigation landmark
  - `aria-current`
  - router links
  - breakpoints, widths and spacing coming from tokens
  - list and detail pane switching
  - h1s and section navigation
  - the auth and first-run pages and their steps.
- `test/app-shell.test.mjs` (jsdom) covers the sections variant (#130): grouped links and their names, the variant choice, the drawer's focus and Escape, `AppShellActions` and full screen.
- Browser checks are recorded in the PR:
  - every template in every theme, Wireframe included, at 1280px and 390px
  - axe
  - 44px targets
  - content clear of the tab bar
  - focus order.
