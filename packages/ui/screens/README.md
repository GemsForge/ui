# Screen contracts

GemsForge/ui#16. A screen contract describes one screen the same way every time, so an agent builds the screen that was approved. It is a JSON file, `<Name>.screen.json`, saved next to the screen's Storybook story `<Name>.stories.tsx` (in this repository, `stories/screens/`). `npm run check` validates every contract, so CI does too.

The reference is [`stories/screens/EntriesDashboard.screen.json`](../stories/screens/EntriesDashboard.screen.json) and its story.

## Fields

| Field | Required | What it says |
|---|---|---|
| `name` | yes | PascalCase, and the same as the file name: `EntriesDashboard` → `EntriesDashboard.screen.json` |
| `purpose` | yes | What the screen is for, in a sentence |
| `frame` | for in-frame templates | `{ "template": "AppShell", "regions": { … } }`: the app frame and what fills its regions |
| `template` | yes | The layout template: `DashboardLayout`, `ListDetailLayout`, `SettingsLayout` (inside `AppShell`), or `AuthLayout`, `FirstRunLayout` (whole pages, no `frame`) |
| `regions` | yes | What fills each of the template's regions. Every required region must be filled |
| `states` | yes | `loading`, `empty`, `error` and `success`, each with a `description`. A state may replace regions (`regions`) |
| `breakpoints` | yes | What changes at each width, narrow to wide. `base` (phone) and `md` (900px, where the templates change) are required; `sm` and `lg` are optional |

The templates, their kinds and their regions are listed in [`templates.json`](templates.json) (exported as `@gemsforge/ui/screens/templates.json`). A region's name is the template's prop, with `children` called `content`.

## Regions

A region holds `content` (text: what goes there), `components` (a list), or both:

```json
"actions": { "components": [{ "component": "Button", "variant": "ghost", "content": "Account" }] }
```

A component entry names:

- `component`: a library component by name. It must have a contract in `contracts/`, or be one of the `parts` in `templates.json` (`PageHeader` and the form kit's connected fields and templates, such as `SignInForm`).
- `variant`, `tone`, `size` (optional): must be options in the component's contract. A part has none.
- `props` (optional): only props the component's contract lists.
- `content` (optional): the text or data it shows.

## Stories

The story file next to the contract exports one story per state: `LoadingState`, `EmptyState`, `ErrorState` and `SuccessState`. The check fails when a contract has no story, a story misses a state, or a screen story has no contract.

## Check

```sh
npm run check -w @gemsforge/ui     # builds, then checks component and screen contracts
node packages/ui/scripts/check-screens.mjs <screens-dir> [contracts-dir]   # another folder
```

In code, `@gemsforge/ui/screens` exports:

- `validateScreen(screen, { components, registry })`: one contract
- `checkScreens({ screensDir, contractsDir })`: a folder, stories included
- `componentContracts(dir)`: resolved component contracts
- `templates()`: the registry
- `SCREEN_STATES` and `STATE_STORIES`
