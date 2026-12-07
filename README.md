# GemsForge UI

`@gemsforge/tokens`: the GemsForge design tokens, themes and framework-free components. GemsForge/ui owns "the materials" in the engine ([platform decision 0001](https://github.com/GemsForge/platform/blob/staging/decisions/0001-dev-engine-ownership.md)); products copy `dist/` into `design/tokens.css` and never edit it by hand.

| Path | What it holds |
|---|---|
| `tokens/contract.json` | The semantic colour tokens every theme must define, and the contrast pairs they must pass |
| `tokens/scales.json` | Type, space, radius, shadow, motion, focus and layout scales |
| `tokens/themes/*.json` | Themes: `gemsforge` (brand, light and dark) and the client themes `espresso`, `ivory`, `onyx` |
| `dist/tokens.css` | Every theme; GemsForge is the default. Generated |
| `dist/themes/<name>.css` | One theme as the page default. Client sites ship only theirs. Generated |
| `dist/tokens.json` | Resolved values for tools. Generated |
| `components/components.css` | Buttons, cards, badges, alerts, form fields, navigation, segmented control, layout helpers |
| `catalog/index.html` | Every token and component in every theme and mode |
| `docs/` | [Tokens](docs/tokens.md), [components](docs/components.md), [adopting in a product](docs/adopting.md), [contrast report](docs/contrast.md) |

## Commands

Node 20+, no dependencies.

```sh
npm run build   # validate tokens, check contrast, write dist/ and docs/contrast.md
npm run check   # fail if dist/ or docs/contrast.md is out of date
npm test        # node --test: contract, contrast, generated files, component rules
npm run smoke   # catalog screenshots + axe + keyboard check in every theme and mode
```

`npm run smoke` needs Playwright and axe-core, which are not dependencies: `npm i --no-save playwright axe-core` first. It writes screenshots and `report.json` to `.smoke/`.

The build fails when a theme misses a token, adds one the contract doesn't know, or a pair falls below WCAG 2.2 AA (4.5:1 text, 3:1 control borders and focus rings).

## Changing a token

1. Edit `tokens/*.json` (add a new semantic colour to `tokens/contract.json` first, with its contrast pairs).
2. `npm run build && npm test`, then `npm run smoke` and look at the screenshots.
3. Commit the source and the regenerated `dist/` and `docs/contrast.md` together.

## Conventions

Branches `<type>/<issue>-<description>` from `staging`; commit subjects and PR titles `type(scope): #issue imperative description`; story PRs target `staging`. The workflows in `.github/workflows/` other than `test.yml` are callers for GemsForge/.github; don't edit them here.
