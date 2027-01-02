# Accessibility checklist

GemsForge/ui#11. One checklist that every GemsForge screen and component must pass, so accessibility isn't decided again for each project. The standard is **WCAG 2.2 level AA**. Where GemsForge sets a stricter rule, the rule says so: 44px targets instead of 24px.

The source of truth is [`accessibility/checklist.json`](../accessibility/checklist.json), exported as `@gemsforge/ui/accessibility/checklist.json` and returned by `checklist()` from `@gemsforge/ui/contracts`. A test fails if this page leaves out an item or one of its success criteria.

## Items

| Id | Item | WCAG 2.2 | Rule | How it is checked |
|---|---|---|---|---|
| `contrast` | Text and controls have enough contrast | 1.4.3, 1.4.11 | Text is at least 4.5:1 against its background (3:1 at 24px, or 19px bold); control borders, focus rings and icons that carry meaning are at least 3:1. Colour is never the only cue. | automated: @gemsforge/tokens checks every contract pair at build (docs/contrast.md); axe color-contrast on every catalog page in every theme and mode. |
| `keyboard` | Everything works with a keyboard | 2.1.1, 2.1.2, 2.4.3 | Every action can be reached and done with Tab, Shift+Tab, Enter, Space, Escape and arrow keys as the contract lists; focus is never trapped except in a modal dialog, and the focus order follows the reading order. | manual: Keyboard pass (docs/accessibility.md); component tests cover the keys each contract lists. |
| `focus-visible` | Focus is always visible | 2.4.7, 2.4.11 | The focused element shows the --focus ring (3px, 3:1 against its background) and is not hidden behind sticky headers, tab bars or dialogs. | manual: Keyboard pass; the catalog smoke checks the skip link's ring; the tokens test requires a :focus-visible rule. |
| `labels` | Every control has a visible label | 1.3.1, 2.5.3, 3.3.2 | Inputs have a visible <label> tied with for/id (a placeholder is not a label); the accessible name contains the visible text; hints are tied with aria-describedby; groups use fieldset and legend. | automated: axe label and label-content-name-mismatch rules; component tests check for/id and aria-describedby. |
| `errors` | Errors say what is wrong and how to fix it | 3.3.1, 3.3.3, 4.1.3 | An error is shown in text next to the field (aria-invalid, tied with aria-describedby), says how to fix it, and is announced: a form's error summary takes focus, a lone error uses role=alert. Typed values are kept. | automated: Form kit tests (test/forms.test.mjs); screen reader pass. |
| `target-size` | Touch targets are at least 44px | 2.5.8 | Every control is at least 44 by 44 CSS pixels (--target-min), beyond WCAG's 24px minimum; a small visual control gets a larger hit area. The opt-in app size (`data-size="app"`) uses 36px with a mouse and 44px on touch screens and below 600px. The opt-in compact size (`.gf-compact`, for dense desktop pages) uses WCAG's 24px minimum. | automated: Contracts require size targets of 44 or more; the catalog smokes measure every control; axe target-size. |
| `reduced-motion` | Motion stops when people ask | 2.3.3, 2.2.2 | Under prefers-reduced-motion: reduce, animations and transitions stop or become a fade; nothing moves for more than 5 seconds without a way to pause it. | automated: Every contract states its reduced-motion fallback; the tokens CSS has one reduced-motion block; browser checks with reduced motion emulated. |
| `names` | Screen readers get a name, role and state | 1.1.1, 4.1.2, 1.3.1 | Every control, landmark, image and region has an accessible name and the right role; states (pressed, busy, invalid, current, expanded) are exposed with ARIA; decorative images are hidden. | manual: axe (button-name, link-name, image-alt, aria-*, landmark rules); screen reader pass (docs/accessibility.md). |
| `reflow` | Content fits a phone without sideways scrolling | 1.4.10, 1.4.4, 1.4.12 | At 320 CSS pixels wide (and at 400% zoom) nothing scrolls sideways or is cut off; text can grow to 200% and take extra spacing. | automated: The catalog smokes check horizontal overflow at 390px in every theme; manual check at 320px and 200% text. |

## In component contracts

Every base contract lists the items it satisfies in `accessibility.checklist`. For example, Button lists `contrast`, `keyboard`, `focus-visible`, `target-size`, `reduced-motion` and `names`. GemsForge variants inherit the list from their base. `npm run check` fails when:

- a contract lists no items, or an id that isn't on the checklist
- a contract leaves out an item its own fields imply:
  - `sizes` implies `target-size`
  - a motion effect implies `reduced-motion`
  - `keyboard` keys imply `keyboard`.

## Automated checks in CI

The `accessibility` job in `.github/workflows/test.yml` runs on every pull request. It installs Playwright and axe-core for the run only, then:

- **Token catalog:** `npm run smoke -w @gemsforge/tokens` checks every theme and mode at 1280px and 390px for serious and critical axe rules, sideways scrolling, page errors, and the skip link's focus.
- **React catalog stories:** `npm run smoke -w @gemsforge/ui` checks every story in [`catalog/stories.mjs`](../catalog/stories.mjs). Each story is rendered to static HTML, then checked in every theme and mode at 1280px and 390px:
  - every WCAG 2.0, 2.1 and 2.2 A and AA axe rule
  - every control at least 44px
  - no sideways scrolling
  - on whole pages, the skip link as the first Tab stop.

  A test fails if a component contract appears in no story.

The `catalog` job (#12) also smokes the [Storybook catalog](catalog.md): every story in light and dark mode at 1280px and 390px. It runs axe, the play functions, and a real Escape press in the dialog.

Run them locally with:

```bash
npm i --no-save playwright axe-core
```

```bash
npm run build && npm run smoke -w @gemsforge/tokens && npm run smoke -w @gemsforge/ui
```

Automated checks find roughly a third to a half of real problems. The manual passes below are required before a release, and for any new component or screen.

## Manual keyboard pass

Use a desktop browser, with the mouse put away.

1. Load the page and press Tab once. The skip link appears with a visible ring. Press Enter: focus moves to the main content.
2. Tab through the whole page. Every control is reached, in reading order, and the ring is always visible. Nothing is hidden behind the header, tab bar or a dialog (`focus-visible`, `keyboard`).
3. Operate each control with the keys its contract lists:
   - Enter and Space on buttons
   - Enter on links
   - Escape closes a dialog, and focus returns to the control that opened it.
   - In an `AppShell` with many sections (#130): below 900px, Menu opens the drawer with focus on its close button, and Escape closes it with focus back on Menu; the full-screen toggle hides the navigation, and Escape brings it back.
4. Submit each form empty. Focus moves to the error summary. Tab to an error link and press Enter: focus moves to that field (`errors`).
5. Repeat at 390px (a phone-sized window) and at 200% zoom (`reflow`).
6. Turn on reduced motion in the operating system and reload. Nothing animates except fades (`reduced-motion`).

## Manual screen reader pass

Use VoiceOver with Safari on macOS or iOS, and NVDA with Firefox or Chrome on Windows.

1. List the landmarks (VoiceOver rotor, or NVDA's D key). There is one banner, one or more named navigations, one main and, on whole pages, a contentinfo (`names`).
2. List the headings. There is one h1, and the levels don't skip.
3. Tab through the controls. Each one announces a name that matches its visible label, its role, and any state: pressed, busy, invalid, current page or current step (`names`, `labels`).
4. Submit a form with errors. The error summary is read out, and each field announces its error with its label (`errors`).
5. Open a dialog. Its title and description are read, and the reading cursor stays inside it until it closes.

## Record

Add a row for each manual pass, newest first. Note failures as issues and link them.

| Date | What | Who | Keyboard | Screen reader | Notes |
|---|---|---|---|---|---|
| 7 Dec 2026 | #37–#42 catalog stories (Chromium) | Automated (Playwright) | Pass: skip link, focus order, dialog Escape and focus return, error summary links, search focus | **Not done** | Screen reader pass outstanding: VoiceOver and NVDA are not available in the build environment. Owner to run before release. |
