# Storybook catalog

The catalog shows every `@gemsforge/ui` component in every option its [contract](../contracts/README.md) lists, in every theme and mode. It is built in CI and kept as a workflow artifact; it is not hosted (owner decision, 7 Dec 2026, #12).

## Open it

- **From CI:** open a run of *Build and test* (any pull request, or a push to `staging` or `master`), find **Artifacts** on its Summary page, download `storybook-catalog` and unzip it. Storybook needs a web server, not `file://`:

  ```bash
  npx http-server storybook-static
  ```

- **Locally**, with live reload, from the repository root:

  ```bash
  npm run build
  ```

  ```bash
  npm run storybook -w @gemsforge/ui
  ```

  Then open http://localhost:6006. `npm run build-storybook -w @gemsforge/ui` writes the static site to `packages/ui/storybook-static/` (not committed).

## What is in it

| Section | Stories |
|---|---|
| Components | Button, TextField, Card, Tag, Breadcrumb, SegmentedToggle, IconButton, Workspace (with EditSurface and EditableText), Default look (NextUp, FlowMap, ItemLabel, KindIcon, Initials, AppLogo, WorkBoard), Icon and PrismMark, Dialog |
| GemsForge | GlowCard and BannerHeader |
| Dashboard | ProcessMap and RenewalCountdown (#98); Kit parts (#120): one matrix story per part in a single file, plus a whole page built from them. Synthetic data |
| Forms | Building blocks (Field, FieldGroup, FormActions, ErrorSummary); templates (sign-in, sign-up, settings, search) with the error and server-error flows |
| Layouts | Dashboard, list and detail (and the detail view on a phone), settings, auth, first-run, all inside AppShell; AppShell with many sections (#130): grouped navigation, page actions, the phone menu drawer and full screen |
| Messenger | The shared messenger (#207, #208): the list and conversation, templates, quick replies, the trash, every state, a site with features off, and a client theme. Stories live in `packages/messenger/stories/`; synthetic people, with the real API handler over an in-memory store |
| Wireframes | Screens in the Wireframe theme, starting with `WireframeStarter`; see [wireframes.md](wireframes.md) |

Each component has three stories:

- **Playground:** one instance; change its args in the Controls panel.
- **AllOptions:** the contract matrix: every combination of variant, tone and size, then one cell per state. A state the contract lists with no cell shows a warning on the page. Hover, focus and pressed are left to the pointer and keyboard.
- **AllThemes:** the same matrix once for every theme and mode, side by side.

The **Theme** and **Mode** toolbars set `data-theme` and `data-mode` on the page, so every story, layouts included, can be seen in any theme. Their lists come from `@gemsforge/tokens/tokens.json`, so a new theme appears without a change here. **Mode** starts at *Match browser*, which leaves `data-mode` off so the page follows the browser's light or dark setting; a dark screenshot of a story then renders dark. Choosing light or dark overrides the browser.

Some stories run a **play function**, a scripted interaction checked as it runs: `Dialog/KeyboardFlow` (focus moves into the dialog and back to its opener), `Forms/Templates/SignUpErrors` (the error summary appears and takes focus) and `SignInServerError` (the busy state, then the server's message).

## Adding a component

1. Write its contract first (`contracts/<Name>.contract.json`).
2. Add `stories/<Name>.stories.tsx` with `Playground`, `AllOptions` and `AllThemes`. Pass the contract to `Matrix`; give `states` one entry per contract state, and `notApplicable` a reason for any that can't be shown.
3. Page and flow components (like `AppShell`, `SettingsLayout` and `Form`) map their contract states to stories in `parameters.contract` instead (a second one in the same file uses its own key, such as `parameters.settingsContract`).

`test/catalog.test.mjs` fails if a contract has no story, a component story skips `Matrix`, or a layout or form template has no story. `npm run check` type-checks the stories (`tsconfig.stories.json`).

## Checks in CI

The `catalog` job in `.github/workflows/test.yml` builds the catalog and runs `npm run smoke:storybook -w @gemsforge/ui`. That opens every story in a light and a dark browser at 1280px and 390px. Each story must:

- show that scheme's page background, with no mode in the URL
- render with no Storybook or page error
- pass its play function
- pass every WCAG 2.2 A and AA axe rule
- show no "Contract states with no story" warning
- not scroll sideways on a phone.

The smoke also sets the Mode toolbar against the browser's setting and checks that the toolbar wins. It presses a real Escape in the Dialog playground and checks that focus returns to the button that opened it. The job then uploads the site, even when the smoke fails, so the failure can be seen.

To run the smoke locally after building the catalog, install the tools first:

```bash
npm i --no-save playwright axe-core
```

```bash
npm run smoke:storybook -w @gemsforge/ui
```

## Figma

The catalog is the source of truth; the Figma file is for exploring and presenting. Use the **Wireframe** theme here for wireframes. See [figma.md](figma.md) for the Figma file and Code Connect.
