# @gemsforge/ui-tamagui

The GemsForgeAPI Console's Tamagui components (`GemButton`, `GemCard`, `GemTextField`, the `G*Field` controls and the rest), with a Tamagui config that takes the GemsForge brand from [`@gemsforge/tokens`](../tokens/README.md).

The Console stays on Tamagui; this package is for Tamagui consumers only. Web products use [`@gemsforge/ui`](../ui/README.md).

```tsx
import { GemButton, tamaguiConfig } from "@gemsforge/ui-tamagui";
import { TamaguiProvider, Theme } from "tamagui";

<TamaguiProvider config={tamaguiConfig} defaultTheme="light">
  <Theme name="gemsforge">
    <GemButton>Save</GemButton>
  </Theme>
</TamaguiProvider>;
```

**Status: published** to GitHub Packages since [#47](https://github.com/GemsForge/ui/issues/47). `npm run build` compiles `src/` with `tsc` to `dist/` (JavaScript, `.d.ts` and the logo image); the package exports `dist/`. The build is for bundlers (Vite, Metro, webpack): its imports have no file extensions and GemLogo imports a PNG, so Node can't run it directly. Tamagui 3, `@tamagui/config`, React 19 and Day.js are peer dependencies. Add a changeset in every PR that changes what it ships (see the [root README](../../README.md#releasing)).

## Provenance

Moved from GemsForgeAPI `Console/packages/ui` (there named `@gemsforge/ui`) in [#14](https://github.com/GemsForge/ui/issues/14). The source is GemsForgeAPI `staging` at commit `b41e9d46408e56d5e266c5a2e93d4260d8abf356`. It was copied without its git history. The source, assets and tests are unchanged apart from the changes listed below.

Changes in the move:

- **Tamagui config from the tokens** (`src/design-system/tamagui.config.ts`). It reads `@gemsforge/tokens/tamagui.json`, the generated Tamagui adapter, and adds:
  - the GemsForge brand sub-themes `light_gemsforge` and `dark_gemsforge`, used with `<Theme name="gemsforge">`. They fill the Console's semantic keys (`action`, `surface`, `controlBorder`, `field*` and the rest) from the brand colours.
  - the `gemsforge` font
  - the `gf*` space, size and radius steps (`$gf4`, `$gfTargetMin`, `$gfCtl`, …)
  - the raw adapter, exported as `gemsforgeTokens`.
- **The Console's own themes are unchanged** (owner decision, 7 Dec 2026): `dark`, `light` (sand) and `knowledge` keep their values, so the Console looks the same. Moving the Console onto the brand themes is a later story.
- **Sand palette:** the `wireframe*` colours, spacing and radii are now `sand*` (`sandColors`, `sandSpacing`, `sandRadii`, `$sandCanvas`, `$sandPane`, …), so they aren't confused with the grey GemsForge wireframe theme. The old `wireframe*` names stay as deprecated aliases with the same values, so existing code keeps working. The `GemButton` tone `"wireframe"` is unchanged.
- **Test tooling:** the component tests run with Vitest and jsdom 29, Tamagui pinned to 3.0.3 as in the Console's lockfile (`vitest.config.ts`, from the Console's `vite.config.ts`). The package tests are in `test/`, and the brand and sand tests in `src/design-system/gemsforge.test.tsx`.

## Carried over from GemsForgeAPI

The components still use some class names from the Console's own `src/styles.css` (for example `g-field-label`, `create-form-field`, `status-pill`, `empty-state`). A second consumer needs those styles until they move into the package. This limit was documented in GemsForgeAPI too.

## Develop

```bash
npm test -w @gemsforge/ui-tamagui
```

```bash
npm run typecheck -w @gemsforge/ui-tamagui
```
