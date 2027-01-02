# GemsForge UI

The shared GemsForge design system: tokens, themes and components that every GemsForge product and client site builds from. GemsForge/ui owns "the materials" in the dev engine ([platform decision 0001](https://github.com/GemsForge/platform/blob/staging/decisions/0001-dev-engine-ownership.md)).

## Packages

| Package | What it is | Status |
|---|---|---|
| [`@gemsforge/tokens`](packages/tokens/README.md) | Design tokens, the GemsForge brand theme, client themes, framework-free components (CSS), catalog, brand exports for design tools | **0.12.0** (#297; publishes with the next release), 0.11.0 published |
| [`@gemsforge/ui`](packages/ui/README.md) | Shared React components built from the tokens | [Component contracts](packages/ui/contracts/README.md) (#2), [theme system](packages/ui/docs/theme.md) (#4), [base components](packages/ui/docs/components.md) (#7, #8), [form kit](packages/ui/docs/forms.md) (#9), [layout templates](packages/ui/docs/layouts.md) (#10), [accessibility checklist](packages/ui/docs/accessibility.md) (#11); **0.10.0** (#297; publishes with the next release), 0.9.0 published |
| [`@gemsforge/ui-tamagui`](packages/ui-tamagui/README.md) | The GemsForgeAPI Console's Tamagui components, with the GemsForge brand from the tokens | Moved in [#14](https://github.com/GemsForge/ui/issues/14); **0.1.10** (#297; publishes with the next release), 0.1.9 published |
| [`@gemsforge/dev-console`](packages/dev-console/README.md) | The dev console: a framework-free `<gf-dev-console>` element showing health, services (PID, port, uptime, start/stop/restart), git branch and staging/master drift, and a synthetic test-client switcher that keeps the active client (#141) | **0.2.1**, published (#173) |
| [`@gemsforge/dev-companion`](packages/dev-companion/README.md) | `gf-dev`: starts an app's services from `gemsforge.dev.json` and answers the console on loopback only; `./hosted` serves FIT/staging with health and test sign-in, never process controls | **0.1.0**, published (first release in #80, published in #122) |
| [`@gemsforge/messenger`](packages/messenger/README.md) | The shared messenger: conversation rules, an API for a site's Worker, the React screens, and the tests for a site's storage | Core and server (#206), screens (#207), templates, quick replies and trash (#208), drafts (#215), deleting one message (#216), several at once and keyboard shortcuts (#210), writing to someone first (#217), files (#219); previewing a template (#258); a readable preview without a look (#266); reply tabs (#274); icons only on a phone (#280); keyboard focus (#283); **0.3.1** (#297; publishes with the next release; 0.3.0 published with #278) |
| [`@gemsforge/pdf`](packages/pdf/README.md) | A small PDF writer for branded letters and forms, with no library or font file; each site passes its own colors and logo | **0.1.0**, published (#287) |
| [`@gemsforge/editor`](packages/editor/README.md) | A page editor made of blocks (documents, grid pages and canvases), built on Tiptap; each app passes its own saving, files and theme | **0.1.0** (#291; publishes with the next release) |

A package marked `private` is never published; the first three are published since [#47](https://github.com/GemsForge/ui/issues/47), and the dev console pair since [#122](https://github.com/GemsForge/ui/issues/122). The messenger has been published since [#251](https://github.com/GemsForge/ui/issues/251).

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
   npm install @gemsforge/messenger                 # the shared messenger, from its first release (React 18 or 19)
   npm install @gemsforge/pdf                       # the PDF writer, from its first release (no other packages needed)
   npm install @gemsforge/editor                    # the block editor, from its first release (React 19)
   npm install @gemsforge/ui-tamagui                # Tamagui components (Tamagui 3, React 19, Day.js)
   npm install -D @gemsforge/dev-console @gemsforge/dev-companion   # dev console for local and FIT builds
   ```

4. **In CI** (GitHub Actions), use `actions/setup-node` with `registry-url: https://npm.pkg.github.com` and `scope: '@gemsforge'`. Two ways to authenticate:
   - **Built-in token (preferred):** give the consuming repository read access to each package it installs (below), add `permissions: packages: read` to the job, and pass `NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}` to `npm ci`. No secret to create or renew.
   - **Personal token:** set `NODE_AUTH_TOKEN` to an Actions secret holding a classic `read:packages` token. A repository outside the GemsForge account (for example under GemsForge-LLC) needs this, from an account that can read GemsForge/ui.
5. **On Cloudflare Pages** (any project whose build runs `npm ci` on a package from here), add `NODE_AUTH_TOKEN` as a **Secret** under the project's Settings → Variables and Secrets, in **both** Production and Preview: they are separate lists. The name must be exactly `NODE_AUTH_TOKEN`. `npm ci` installs dev dependencies too, so a dev-only package still needs it.

### Give a repository read access to a package

The packages belong to the GemsForge account (not an organization), so they are listed at [github.com/GemsForge?tab=packages](https://github.com/GemsForge?tab=packages).

1. **Open the package** there, then **Package settings** in the right sidebar.
2. **Manage Actions access** → **Add Repository** → pick the consuming repository → role **Read**.
3. **Repeat** for each `@gemsforge` package that repository installs.

**Example:** Aura (GemsForge/aura-logbook-api#521) installs `@gemsforge/dev-console` and `@gemsforge/dev-companion`, so both packages list `aura-logbook-api` with Read, Aura's `ui-checks.yml` uses `GITHUB_TOKEN`, and both Aura Pages projects (`aura-logbook-fit`, `aura-logbook`) hold `NODE_AUTH_TOKEN` in Production and Preview.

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
| `npm run build` | Builds every package that has a build, tokens first because other packages copy its values: tokens writes `dist/` and `docs/contrast.md`; `@gemsforge/ui` compiles its TypeScript with `tsc` into `dist/` (not committed) |
| `npm run check` | Fails if a package's committed generated files are out of date, or a component contract is invalid (the ui check builds the package first) |
| `npm test` | Workspace rules (`test/`; for example, no two files may share a name on a disk that ignores letter case, such as a Mac's), then every package's own tests. The `@gemsforge/ui` tests import the built `dist/`, so run `npm run build` first; `npm run verify` does |
| `npm run typecheck -w @gemsforge/ui` | Type-checks `@gemsforge/ui` without writing `dist/` |
| `npm run smoke -w @gemsforge/tokens` | Catalog screenshots, axe and keyboard check in every theme and mode (needs `npm i --no-save playwright axe-core`) |
| `npm run storybook -w @gemsforge/ui` | The [Storybook catalog](packages/ui/docs/catalog.md) at http://localhost:6006 (run `npm run build` first); CI keeps a built copy as the `storybook-catalog` artifact |

A new package goes in `packages/<name>/` with a `package.json` named `@gemsforge/<name>`, a `test` script, a README, and the same `repository` and `publishConfig` fields as the others. `test/workspace.test.mjs` fails until it has them.

## Releasing

**Versions:** semantic versioning, with a `CHANGELOG.md` per package, both managed by [Changesets](https://github.com/changesets/changesets). Publishing is manual and needs the owner's approval, because it ships to every consuming app.

**How a change gets published**

```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Comfortaa, Verdana, sans-serif","fontSize":"15px","background":"#ffffff","textColor":"#1f2a22","primaryColor":"#f4f4f2","primaryTextColor":"#1f2a22","primaryBorderColor":"#365e3c","secondaryColor":"#ffffff","secondaryTextColor":"#1f2a22","secondaryBorderColor":"#5f6b66","tertiaryColor":"#ffffff","tertiaryTextColor":"#1f2a22","tertiaryBorderColor":"#5f6b66","lineColor":"#365e3c","clusterBkg":"#ffffff","clusterBorder":"#5f6b66","titleColor":"#1f2a22","edgeLabelBackground":"#ffffff","nodeTextColor":"#1f2a22","cScale0":"#365e3c","cScaleLabel0":"#ffffff","cScale1":"#e3ede4","cScaleLabel1":"#1f2a22","cScale2":"#f4f4f2","cScaleLabel2":"#1f2a22","cScale3":"#e3ede4","cScaleLabel3":"#1f2a22","cScale4":"#f4f4f2","cScaleLabel4":"#1f2a22","cScale5":"#e3ede4","cScaleLabel5":"#1f2a22","cScale6":"#f4f4f2","cScaleLabel6":"#1f2a22","cScale7":"#e3ede4","cScaleLabel7":"#1f2a22","cScale8":"#f4f4f2","cScaleLabel8":"#1f2a22","cScale9":"#e3ede4","cScaleLabel9":"#1f2a22","cScale10":"#f4f4f2","cScaleLabel10":"#1f2a22","cScale11":"#e3ede4","cScaleLabel11":"#1f2a22","cScalePeer0":"#365e3c","cScalePeer1":"#365e3c","cScalePeer2":"#365e3c","cScalePeer3":"#365e3c","cScalePeer4":"#365e3c","cScalePeer5":"#365e3c","cScalePeer6":"#365e3c","cScalePeer7":"#365e3c","cScalePeer8":"#365e3c","cScalePeer9":"#365e3c","cScalePeer10":"#365e3c","cScalePeer11":"#365e3c","cScaleInv0":"#365e3c","cScaleInv1":"#365e3c","cScaleInv2":"#365e3c","cScaleInv3":"#365e3c","cScaleInv4":"#365e3c","cScaleInv5":"#365e3c","cScaleInv6":"#365e3c","cScaleInv7":"#365e3c","cScaleInv8":"#365e3c","cScaleInv9":"#365e3c","cScaleInv10":"#365e3c","cScaleInv11":"#365e3c"},"flowchart":{"curve":"linear","padding":14,"nodeSpacing":36,"rankSpacing":44,"htmlLabels":true,"wrappingWidth":300,"useMaxWidth":false},"themeCSS":".cluster-label, .cluster-label span, .titleText, .section text, b, strong { font-family: Georgia, 'Times New Roman', serif; } .cluster-label span { font-weight: 700; } .edgeLabel { color: #5f6b66; } .eventWrapper { filter: none; }","timeline":{"useMaxWidth":false,"padding":8}}}%%
%% title: How a change gets published
%% caption: Changesets pile up on staging until a version PR applies them; only a run on master publishes.
flowchart TB
  A[<b>Changeset in each PR</b><br/>.changeset/*.md]:::key --> B[<b>Version PR into staging</b><br/>npm run version-packages]
  B --> C[<b>Release PR into master</b><br/>chore/N-release-date]
  C --> D{Owner approves?}
  D -- no --> C
  D -- yes --> E[<b>Run Release packages</b><br/>Actions, on master]
  E --> F[<b>Check the packages page</b><br/>versions and tags]:::done
  classDef key fill:#365e3c,stroke:#365e3c,color:#ffffff,font-weight:bold
  classDef done fill:#e3ede4,stroke:#365e3c,color:#1f2a22
```

**Caption:** changesets pile up on `staging` until a version PR applies them; only a run on `master` publishes.

1. **Add a changeset in each PR** that changes a published package: run `npm run changeset`, choose the packages and the bump (patch for fixes, minor for additions, major for breaking changes), write one line for the changelog, and commit the file it creates in `.changeset/`.
2. **Open a version PR into `staging`.** From a story branch, run `npm run version-packages`, then `npm install --package-lock-only` (the lock file records each workspace's version) and `npm run verify`. It applies every pending changeset: bumps versions, writes the changelogs, deletes the used changeset files. Update the Packages table above. Review and merge as usual.
3. **Open the release PR into `master`** from `chore/<issue>-release-<date>`, cut from `staging`. The owner approves the merge.
4. **Run the workflow.** Actions → *Release packages* → Run workflow on `master` (it refuses other branches), or `gh api -X POST repos/GemsForge/ui/actions/workflows/release.yml/dispatches -f ref=master`. It runs every check and test, publishes any version not yet on GitHub Packages, then a separate job, the only one that can write to the repository, tags each published version (`@gemsforge/<package>@<version>`) on the released commit and creates its GitHub release.
5. **Check it.** Each new version shows on [the packages page](https://github.com/GemsForge?tab=packages) and has a tag. If tagging failed (before #133 the runner had no git identity, so the 16 Dec 2026 release has no tags), the packages are still published: tag the release commit by hand with `git tag @gemsforge/<package>@<version> <commit>` for each version, then `git push origin --tags`.
6. **First release of a new package:** give each consuming repository read access ([above](#give-a-repository-read-access-to-a-package)) before its CI needs it.

**What a GitHub release holds** (#212): the published package file, its SHA-256 checksum and that version's changelog. Sites read it without a package token, and the shared [package update workflow](https://github.com/GemsForge/.github#shared-package-updates) opens their update pull requests from it. A private package gets none, because it isn't published.

**Example:** `@gemsforge/tokens@0.9.0` holds `gemsforge-tokens-0.9.0.tgz` and `gemsforge-tokens-0.9.0.tgz.sha256`. Check a download with `shasum -a 256 -c gemsforge-tokens-0.9.0.tgz.sha256`.

**If creating a release fails**, the version is still published and tagged. Download the `release-files` artifact from the run, then attach its files by hand:

```sh
gh release create @gemsforge/tokens@0.9.0 gemsforge-tokens-0.9.0.tgz gemsforge-tokens-0.9.0.tgz.sha256 --verify-tag --title @gemsforge/tokens@0.9.0 --notes-file gemsforge-tokens-0.9.0.md --latest=false
```

**Example:** #122 published `@gemsforge/dev-console` and `@gemsforge/dev-companion` 0.1.0 (with `tokens` 0.4.0, `ui` 0.3.0 and `ui-tamagui` 0.1.2 from the other pending changesets): version PR into `staging`, release PR `chore/124-release-2026-12-16` (#124) into `master`, then one *Release packages* run.

## Conventions

Branches `<type>/<issue>-<description>` from `staging`; commit subjects and PR titles `type(scope): #issue imperative description`; story PRs target `staging`. The workflows in `.github/workflows/` other than `test.yml` and `release.yml` are callers for [GemsForge/.github](https://github.com/GemsForge/.github); don't edit them here.
