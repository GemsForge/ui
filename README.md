# GemsForge UI

The shared GemsForge design system: tokens, themes and components that every GemsForge product and client site builds from. GemsForge/ui owns "the materials" in the dev engine ([platform decision 0001](https://github.com/GemsForge/platform/blob/staging/decisions/0001-dev-engine-ownership.md)).

## Packages

| Package | What it is | Status |
|---|---|---|
| [`@gemsforge/tokens`](packages/tokens/README.md) | Design tokens, the GemsForge brand theme, client themes, framework-free components (CSS), catalog, brand exports for design tools | **0.3.0**, published |
| [`@gemsforge/ui`](packages/ui/README.md) | Shared React components built from the tokens | [Component contracts](packages/ui/contracts/README.md) (#2), [theme system](packages/ui/docs/theme.md) (#4), [base components](packages/ui/docs/components.md) (#7, #8), [form kit](packages/ui/docs/forms.md) (#9), [layout templates](packages/ui/docs/layouts.md) (#10), [accessibility checklist](packages/ui/docs/accessibility.md) (#11); **0.2.0**, published |
| [`@gemsforge/ui-tamagui`](packages/ui-tamagui/README.md) | The GemsForgeAPI Console's Tamagui components, with the GemsForge brand from the tokens | Moved in [#14](https://github.com/GemsForge/ui/issues/14); **0.1.1**, published |
| [`@gemsforge/dev-console`](packages/dev-console/README.md) | The dev console: a framework-free `<gf-dev-console>` element showing health, services (PID, port, uptime, start/stop/restart), git branch and staging/master drift, and a synthetic test-client switcher | **0.1.0**, first release in #80 (not yet published) |
| [`@gemsforge/dev-companion`](packages/dev-companion/README.md) | `gf-dev`: starts an app's services from `gemsforge.dev.json` and answers the console on loopback only; `./hosted` serves FIT/staging with health and test sign-in, never process controls | **0.1.0**, first release in #80 (not yet published) |

A package marked `private` is never published; the first three are published since [#47](https://github.com/GemsForge/ui/issues/47), and the dev console pair publishes from #80.

## Install

The packages are published privately to **GitHub Packages** (`https://npm.pkg.github.com`) under the `@gemsforge` scope.

1. **Create a token.** On GitHub: Settings → Developer settings → Personal access tokens → *Tokens (classic)* → new token with the `read:packages` scope. Keep it out of the repository.
2. **Tell npm where `@gemsforge` lives.** In the consuming project, add an `.npmrc` next to `package.json`:

   ```ini
   @gemsforge:registry=https://npm.pkg.github.com
   //npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
   ```

   Then export the token in your shell before installing: `export NODE_AUTH_TOKEN=<your token>`.
3. **Install.**

   ```sh
   npm install @gemsforge/tokens
   npm install @gemsforge/ui react-aria-components   # React components (React 18 or 19)
   npm install @gemsforge/ui-tamagui                # Tamagui components (Tamagui 3, React 19, Day.js)
   npm install -D @gemsforge/dev-console @gemsforge/dev-companion   # dev console for local and FIT builds
   ```

4. **In CI** (GitHub Actions), use `actions/setup-node` with `registry-url: https://npm.pkg.github.com` and `scope: '@gemsforge'`, and set `NODE_AUTH_TOKEN` to a secret holding a `read:packages` token. A repository outside the GemsForge organization (for example under GemsForge-LLC) needs a token from an account that can read GemsForge/ui.

## Use

### `@gemsforge/tokens`

Import the CSS once at the app's entry point, then use semantic tokens such as `var(--surface)`, `var(--ink)` and `var(--accent)` instead of hex values.

```js
// A GemsForge product: brand theme by default, every theme available, light and dark
import '@gemsforge/tokens/tokens.css';
import '@gemsforge/tokens/components.css'; // optional: buttons, cards, forms, navigation

// A client site: ship only that client's theme, never the GemsForge brand
import '@gemsforge/tokens/themes/espresso.css';
```

Switch theme and mode with `data-theme` and `data-mode` on `<html>`. Resolved values for tools are in `@gemsforge/tokens/tokens.json`. Details: [tokens](packages/tokens/docs/tokens.md), [components](packages/tokens/docs/components.md), [fonts](packages/tokens/docs/fonts.md), [kit adapters](packages/tokens/docs/adapters.md), [adopting in a product](packages/tokens/docs/adopting.md).

### `@gemsforge/ui` and `@gemsforge/ui-tamagui`

Published to GitHub Packages; see [Install](#install). Each package's README describes what it ships. Every `@gemsforge/ui` component starts as a [contract](packages/ui/contracts/README.md): read a component's contract before building or using it.

## Develop

Node 20 or later. From the repository root:

```sh
npm install      # installs the workspace and links the packages to each other
npm run verify   # check generated files are current, build every package, run every test
```

| Command | What it does |
|---|---|
| `npm run build` | Builds every package that has a build: tokens writes `dist/` and `docs/contrast.md`; `@gemsforge/ui` compiles its TypeScript with `tsc` into `dist/` (not committed) |
| `npm run check` | Fails if a package's committed generated files are out of date, or a component contract is invalid (the ui check builds the package first) |
| `npm test` | Workspace rules (`test/`), then every package's own tests. The `@gemsforge/ui` tests import the built `dist/`, so run `npm run build` first; `npm run verify` does |
| `npm run typecheck -w @gemsforge/ui` | Type-checks `@gemsforge/ui` without writing `dist/` |
| `npm run smoke -w @gemsforge/tokens` | Catalog screenshots, axe and keyboard check in every theme and mode (needs `npm i --no-save playwright axe-core`) |
| `npm run storybook -w @gemsforge/ui` | The [Storybook catalog](packages/ui/docs/catalog.md) at http://localhost:6006 (run `npm run build` first); CI keeps a built copy as the `storybook-catalog` artifact |

A new package goes in `packages/<name>/` with a `package.json` named `@gemsforge/<name>`, a `test` script, a README, and the same `repository` and `publishConfig` fields as the others. `test/workspace.test.mjs` fails until it has them.

## Releasing

Versions follow [semantic versioning](https://semver.org) and each package keeps a `CHANGELOG.md`, both managed by [Changesets](https://github.com/changesets/changesets).

1. **In each PR** that changes a published package, run `npm run changeset`, choose the packages and the bump (patch for fixes, minor for additions, major for breaking changes), write one line for the changelog, and commit the file it creates in `.changeset/`.
2. **To prepare a release**, run `npm run version-packages` on a branch. It applies the pending changesets: bumps versions, writes the changelogs, and deletes the used changeset files. Open a PR with the result.
3. **To publish**, after that PR merges into `staging`, cut `chore/<issue>-release-<date>` from `staging` and open a release PR into `master`. Once it merges, run the *Release packages* workflow on `master` (Actions → Release packages → Run workflow; it refuses other branches). It runs every check and test, publishes any version that is not on GitHub Packages yet, then a separate job, the only one that can write to the repository, tags each published version (`@gemsforge/<package>@<version>`) on the released commit. If tagging fails, the packages are still published; tag the release commit by hand from a local clone: `git tag @gemsforge/<package>@<version> <commit>` for each published version, then `git push origin --tags`.

## Conventions

Branches `<type>/<issue>-<description>` from `staging`; commit subjects and PR titles `type(scope): #issue imperative description`; story PRs target `staging`. The workflows in `.github/workflows/` other than `test.yml` and `release.yml` are callers for [GemsForge/.github](https://github.com/GemsForge/.github); don't edit them here.
