# @gemsforge/ui-tamagui

## 0.1.10

### Patch Changes

- Updated dependencies [324040f]
- Updated dependencies [2ea3126]
  - @gemsforge/tokens@0.12.0

## 0.1.9

### Patch Changes

- Updated dependencies [1a16169]
  - @gemsforge/tokens@0.11.0

## 0.1.8

### Patch Changes

- Updated dependencies [87a4edb]
  - @gemsforge/tokens@0.10.0

## 0.1.7

### Patch Changes

- Updated dependencies [7d014f6]
  - @gemsforge/tokens@0.9.0

## 0.1.6

### Patch Changes

- 9cdbc7c: Content, highlight and code colours (#157): `--text-<name>` and `--highlight-<name>` for mint, gold, blue, green, purple, orange, red and gray, and `--code-*` colours for code blocks. Every theme gets light and dark defaults from `tokens/content.json` and may override any of them; the build checks them at 4.5:1. They are in `tokens.css`, `themes/*.css`, `tokens.json`, the DTCG file, the Tamagui themes (`textMint`, `codeBg`, …) and the catalog. The Tamagui GemsForge sub-themes now carry them too.
- Updated dependencies [8975394]
- Updated dependencies [9cdbc7c]
- Updated dependencies [cef4ac9]
  - @gemsforge/tokens@0.8.0

## 0.1.5

### Patch Changes

- 73d308d: Squarer control corners (#65): `--r-ctl` is 6px (was 10px) in every theme, client themes included, so buttons, fields and other controls match the precise mood. The MUI `shape.borderRadius` and the Tamagui `ctl` and `gfCtl` radii follow. Card, panel and pill corners are unchanged. To keep the old corner, set `--r-ctl: 10px` on your theme's element.
- Updated dependencies [cf38fd9]
- Updated dependencies [73d308d]
  - @gemsforge/tokens@0.7.0

## 0.1.4

### Patch Changes

- Updated dependencies [cfdaf47]
- Updated dependencies [55041ee]
- Updated dependencies [7852a6b]
  - @gemsforge/tokens@0.6.0

## 0.1.3

### Patch Changes

- Updated dependencies [81bc0a4]
  - @gemsforge/tokens@0.5.0

## 0.1.2

### Patch Changes

- Updated dependencies [0cf8af1]
- Updated dependencies [5556bfa]
- Updated dependencies [2e82c0e]
- Updated dependencies [991835b]
  - @gemsforge/tokens@0.4.0

## 0.1.1

### Patch Changes

- Updated dependencies [5cb76de]
- Updated dependencies [3f5d356]
- Updated dependencies [8692359]
  - @gemsforge/tokens@0.3.0

## 0.1.0

### Minor Changes

- First published release (#47). The GemsForgeAPI Console's 19 Tamagui components, moved in #14, with the sand palette (formerly `wireframe`, kept as deprecated aliases) and `light_gemsforge` / `dark_gemsforge` themes generated from `@gemsforge/tokens`. Ships compiled JavaScript with typings for bundlers (Vite, Metro, webpack); Tamagui, React and Day.js are peers.

### Patch Changes

- Updated dependencies [a6d3385]
- Updated dependencies [6731ad3]
- Updated dependencies [7d6fd28]
- Updated dependencies [bdceb57]
- Updated dependencies [9a749ee]
- Updated dependencies [00961bd]
- Updated dependencies [4022945]
- Updated dependencies [5d8ac4b]
- Updated dependencies [792d260]
  - @gemsforge/tokens@0.2.0
