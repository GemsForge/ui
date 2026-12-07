# Figma and Code Connect

**Storybook is the source of truth** for `@gemsforge/ui`: the components, their [contracts](../contracts/README.md) and the [Storybook catalog](catalog.md) decide what a component is. Figma is for exploring and presenting only. When Figma and Storybook disagree, Storybook wins, and the Figma file is updated to match, never the other way round (#19).

Wireframes are made in Storybook, not Figma: choose **Wireframe** in the Theme toolbar to see any story or screen in the grey wireframe theme (owner decision, 7 Dec 2026).

## The Figma file

[GemsForge UI library](https://www.figma.com/design/sGLqGMS6M5tOl0SkBIU7gX/GemsForge-UI-library), in the owner's Figma account (Starter plan). It holds:

| Part | What | Built from |
|---|---|---|
| Variables: `Primitives` | Brand kit colours (`brand/*`) and the grey palette (`grey/*`), hidden from pickers | `@gemsforge/tokens` `tokens.dtcg.json` |
| Variables: `Scale` | `space/*`, `radius/*`, `font-size/*`, `target/min` | The same file |
| Variables: `Theme / GemsForge Light`, `Theme / GemsForge Dark`, `Theme / Wireframe Light`, `Theme / Wireframe Dark` | The 29 semantic colours (`color/surface`, `color/ink`, `color/accent`, …), aliased to the primitives where the tokens are | The same file |
| Component set: `Button` | Variant (Solid, Outline, Ghost) × Tone (Primary, Neutral, Danger) × Size (md, lg) × State (Default, Disabled, Loading): 54 variants, bound to the GemsForge Light variables; text property `Label` | [`Button.contract.json`](../contracts/Button.contract.json) |

Every variable has its CSS name as its web code syntax (`var(--accent)`), so Dev Mode shows the token to use.

Limits of the Starter plan, which shape the file:

- A variable collection can have **one mode** only, so each theme and mode is its own collection instead of one collection with four modes. Components are bound to GemsForge Light; the other collections are for reference.
- Team files have at most three pages.
- **Code Connect can't be published**: it needs an Organization or Enterprise plan with a Dev or Full seat ([Figma docs](https://developers.figma.com/docs/code-connect)).

TextField, Card, Dialog, Tag and TagGroup are not in the Figma file (owner decision, 7 Dec 2026: Storybook is the wireframe tool, the Figma file stays as it is).

## Code Connect

Code Connect shows the real `@gemsforge/ui` code in Figma's Dev Mode when someone inspects a Figma component.

| File | Purpose |
|---|---|
| [`figma.config.json`](../figma.config.json) | Includes `figma/*.figma.ts` with the label `React` |
| [`figma/Button.figma.ts`](../figma/Button.figma.ts) | Maps the Figma `Button` set to `Button`: `Label` → `children`, `Variant` → `variant`, `Tone` → `tone`, `Size` → `size`, `State` → `disabled` / `loading` |
| [`tsconfig.figma.json`](../tsconfig.figma.json) | Type-checks the templates (`npm run check` and `npm run typecheck`) |
| [`test/figma.test.mjs`](../test/figma.test.mjs) | Fails when a mapped component has no contract, a mapped prop isn't in its contract, or an enum maps values the contract doesn't allow |

The files are **parserless templates** (`.figma.ts`, `figma.code`), the only format Code Connect CLI v2 reads; it rejects the older parser-based `.figma.tsx` files.

### Map another component

1. Build the component in Figma with the property names and values of its contract (variants, tones, sizes, states).
2. Copy the component set's link (it ends in `?node-id=…`).
3. Add `figma/<Name>.figma.ts` with `// url=`, `// source=` and `// component=` lines, as in `Button.figma.ts`. Map only props that exist in the contract.
4. Run `npm run check -w @gemsforge/ui` and `npm test -w @gemsforge/ui`.
5. Preview what would be published, without publishing:

   ```bash
   cd packages/ui
   npx figma connect parse
   ```

### Publish (owner only)

Publishing sends the mappings to Figma. Nothing has been published. It needs:

- the Figma file on an **Organization or Enterprise** plan, with a **Dev or Full** seat for the person publishing;
- the components **published to a team library** from that file;
- a Figma personal access token with the Code Connect write scope and File content read scope.

The owner sets the token in their own shell. Never commit it, put it in a file in this repository, or add it as an Actions secret without approval:

```bash
cd packages/ui
export FIGMA_ACCESS_TOKEN=…   # your token, in your shell only
npx figma connect publish --dry-run
npx figma connect publish
```

`npx figma connect unpublish` removes the mappings again.
