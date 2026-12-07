# Wireframes in Storybook

GemsForge/ui#62. **Storybook is the GemsForge wireframe tool** (owner decision, 7 Dec 2026). A wireframe is a screen built from the real `@gemsforge/ui` components and layout templates, shown in the grey **Wireframe** theme so the layout is judged without brand colour. Because it uses the real components, a wireframe can't drift from what gets built, and an approved wireframe becomes the production screen by switching the theme (as the devwiki screens did, [devwiki-production.md](devwiki-production.md)).

Figma is not used for wireframes; see [figma.md](figma.md).

## Where wireframes live

| What | Where |
|---|---|
| Wireframes | The **Wireframes** section of Storybook, from `stories/screens/wireframes/` |
| The starter to copy | `Wireframes/WireframeStarter`: `WireframeStarter.stories.tsx` and `WireframeStarter.screen.json` |
| The shared globals | `stories/wireframes.ts`: `wireframe` (the theme) and `phone` (a 390px-class viewport) |
| Worked examples | The devwiki screens, `Screens/devwiki/*` (#17), which also open in the Wireframe theme |

Each wireframe's meta is

```ts
const meta = { title: 'Wireframes/<Name>', tags: ['wireframe'], parameters: { layout: 'fullscreen' }, globals: wireframe } satisfies Meta;
```

The title puts it in the Wireframes section, and `globals: wireframe` opens it in the Wireframe theme without the toolbar. Storybook reads the title and tags from the file without running it, so they stay written out, not built by a function. The **Mode** toolbar still switches light and dark. To compare a wireframe with another theme, open the story on its own and pick the theme there, or add a story with other `globals` (as devwiki's `Production` stories do).

## Make a wireframe

1. **Copy the starter.** In `packages/ui/stories/screens/wireframes/`, copy `WireframeStarter.stories.tsx` and `WireframeStarter.screen.json` to `<Name>.stories.tsx` and `<Name>.screen.json` (PascalCase, the same name in both).
2. **Write the contract first.** In `<Name>.screen.json`, set `name` and `purpose`, pick the `template` (`DashboardLayout`, `ListDetailLayout`, `FocusLayout`, `SettingsLayout` inside `AppShell`, or `AuthLayout`, `FirstRunLayout`), and say what fills each region, what each state shows and what changes at each width. The format is in [screens/README.md](../screens/README.md).
3. **Build the story from the contract.** Set the meta's title to `Wireframes/<Name>`, compose the layout from library components only, and export `LoadingState`, `EmptyState`, `ErrorState`, `SuccessState` and `SuccessStateMobile` (with `globals: phone`). Use synthetic content: no client or personal data.
4. **Look at it.** Run Storybook and open **Wireframes → `<Name>`**:

   ```bash
   npm run build
   npm run storybook -w @gemsforge/ui
   ```

5. **Check it.** From the repository root:

   ```bash
   npm run verify
   npm i --no-save playwright axe-core
   npm run build-storybook -w @gemsforge/ui
   npm run smoke:storybook -w @gemsforge/ui
   ```

   `npm run check` fails for an invalid contract, a missing story or a missing state; `test/wireframes.test.mjs` fails for a wireframe outside the Wireframes section or not in the Wireframe theme. The Storybook smoke runs axe and the sideways-scroll check on every story, at desktop and phone widths, in light and dark.

6. **Share it.** Open a PR into `staging`. CI builds the catalog and attaches it to the run as the `storybook-catalog` artifact; reviewers download it and open the Wireframes section ([catalog.md](catalog.md)). The catalog isn't hosted (hosting is out of scope, owner decision 7 Dec 2026).

## When a wireframe needs something the library lacks

Don't draw it by hand in the story. Use the nearest library component as a labelled stand-in (as the devwiki schematic and collectible card were) and record the gap: a new component starts with a contract and its own story (`contracts/README.md`).
