# @gemsforge/tokens

The GemsForge design tokens, themes and framework-free components. Products install the package (see [Install](../../README.md#install) in the root README) or copy `dist/` into `design/tokens.css`, and never edit the generated files by hand.

| Path | What it holds |
|---|---|
| `tokens/brand.json` | Layer 1: the brand kit colours. Themes reference them; nothing redefines them |
| `tokens/palettes.json` | Primitive colour ramps that themes reference (`{palette.grey.50}`) |
| `tokens/contract.json` | The semantic colour tokens every theme must define, and the contrast pairs they must pass |
| `tokens/scales.json` | Type, space, radius, shadow, motion, focus, layout and breakpoint scales |
| `tokens/slots.json` | The product and client theme names that may be added |
| `tokens/themes/*.json` | Themes: `gemsforge` (brand) and `wireframe` (grey), each light and dark, the product themes `devwiki` and Prism Garden for Aura Logbook (`aurora`, `earth`, `ocean`, `sunset`, `amethyst`, `midnight`), and the client themes `espresso`, `ivory`, `onyx` |
| `dist/tokens.css` | Every theme; GemsForge is the default. Generated |
| `dist/themes/<name>.css` | One theme as the page default. Client sites ship only theirs. Generated |
| `dist/tokens.json` | Resolved values for tools. Generated |
| `dist/tokens.dtcg.json` | The same tokens in the W3C Design Tokens (DTCG) format, with brand and palette aliases, for Figma and token tools. Generated |
| `dist/brand/` | Brand exports for design and video tools: Canva, Google Slides, Keynote and Pages, Office theme colours, a hex and RGB sheet for CapCut, and the [brand sheet](dist/brand/brand-sheet.html). How to load each: [dist/brand/README.md](dist/brand/README.md). Generated |
| `components/components.css` | Buttons, cards, badges, alerts, form fields, navigation, segmented control, layout helpers |
| `catalog/index.html` | Every token and component in every theme and mode |
| `docs/` | [Tokens](docs/tokens.md), [components](docs/components.md), [fonts](docs/fonts.md), [kit adapters](docs/adapters.md), [adopting in a product](docs/adopting.md), [contrast report](docs/contrast.md) |

## Commands

Node 20+, no dependencies. Run these from `packages/tokens/`, or from the repository root with `-w @gemsforge/tokens` (the root `npm run verify` runs check, build and test for every package).

```sh
npm run build   # validate tokens, check contrast, write dist/ and docs/contrast.md
npm run check   # fail if dist/ or docs/contrast.md is out of date
npm test        # node --test: contract, contrast, generated files, component rules
npm run smoke   # catalog screenshots + axe + keyboard check in every theme and mode
```

`npm run smoke` needs Playwright and axe-core, which are not dependencies: `npm i --no-save playwright axe-core` first. It writes screenshots and `report.json` to `.smoke/`.

The build fails when a theme misses a token, adds one the contract doesn't know, repeats or misuses a brand colour, uses an unknown reference or an unslotted name, overrides any font but the heading, or a pair falls below WCAG 2.2 AA (4.5:1 text, 3:1 control borders and focus rings).

## Changing a token

1. Edit `tokens/*.json` (add a new semantic colour to `tokens/contract.json` first, with its contrast pairs).
2. `npm run build && npm test`, then `npm run smoke` and look at the screenshots.
3. Commit the source and the regenerated `dist/` and `docs/contrast.md` together.
4. Add a changeset (`npm run changeset` from the root) so the change gets a version and a changelog line. See [Releasing](../../README.md#releasing).
