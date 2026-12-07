# devwiki: from wireframe to production

GemsForge/ui#18. The devwiki screens in `stories/screens/devwiki/` were approved as wireframes in the grey Wireframe theme (#17). They become devwiki's production screens by switching the theme, with no component changes:

```js
document.documentElement.dataset.theme = 'devwiki'; // or <ThemeProvider> with the devwiki theme (docs/theme.md)
```

Each screen has `Production` and `ProductionMobile` stories. Both reuse the approved `SuccessState` and change only the `theme` global. `test/devwiki-screens.test.mjs` checks this for every screen.

The `devwiki` theme is a product theme in `@gemsforge/tokens` (`tokens/themes/devwiki.json`, slot `product.devwiki`):

- **From the devwiki brief:** the P1 "forest at night" colours, the near-white mist page `#FAFCFB` and the Bricolage Grotesque heading font. The brief is GemsForge/dev-wiki-api `design/DESIGN-BRIEF.md`.
- **Proposed** (see `packages/tokens/docs/tokens.md`):
  - line-strong, control-line, the hovers and tint-line
  - the dark-mode accent text, the focus colours and the status colours

Every contrast pair passes AA in light and dark.

## Differences from the devwiki brief

Each difference is either fixed here or accepted, with the reason and who owns it.

| # | Difference | Status |
|---|---|---|
| 1 | The collectible card stand-in used the rarity "Uncommon", which is not one of the brief's four (common, rare, epic, legendary) | **Fixed**: the rarity is typed to the four, and the stories use "Rare" |
| 2 | The logo had the wordmark only, without the dark forest "d." circle | **Fixed**: the stand-in brand has the mark (decorative, `aria-hidden`; the link's name stays "devwiki") |
| 3 | Trail yellow, the three layer traces (coral, blue, green) and the rarity frame colours aren't in the theme | **Accepted**: they're devwiki-only colours with one job each. The semantic contract has no slot for them, and a theme may not add tokens. The devwiki app defines them next to the schematic and the card (dev-wiki-api #49, #50) |
| 4 | The system schematic is a stand-in: part buttons and layer tags on a card. It has no night surface, wiring, lit trail or layer traces, and it pans (scrolls sideways) even at desktop width | **Accepted**: devwiki builds the schematic (dev-wiki-api #49). It should fit the width at desktop and pan only on a phone |
| 5 | The collectible card is a stand-in, the featured (inverse) card. It has no 4–5px rarity frame, no solid title band, no card number set in mono, and no flip | **Accepted**: devwiki builds the card (dev-wiki-api #50). The stand-in keeps the order the brief sets: title band, rarity in text, question, stacks |
| 6 | The library doesn't load Bricolage Grotesque. The theme names it first, and the stories fall back to the next font in the stack | **Accepted**: font files are the app's job. devwiki loads Bricolage Grotesque (600–800) |
| 7 | Body and code text use the GemsForge stacks (`--font-sans`, `--font-mono`), not Manrope and IBM Plex Mono | **Accepted for now**: the devwiki brief calls Manrope and IBM Plex Mono the shared GemsForge fonts. Changing the library's body font is a GemsForge-wide decision for the GemsForge UI brief (#29). A theme may override only its heading font |
| 8 | Spacing, radius and the type scale are the library's | **Accepted**: the devwiki brief marks its own values as proposed. The library's scale applies until the owner decides otherwise |
| 9 | Below `md`, the AppShell tab bar is fixed to the bottom | **Accepted**: this is the library's AppShell behaviour, and the brief doesn't ask for anything else |

## Not verified

- No screen reader pass yet: the keyboard and axe checks ran, but no screen reader was used.
- The never-list of the GemsForge UI brief: that brief is not written yet (#29). The devwiki brief's never-list is covered by `test/devwiki-screens.test.mjs`.
