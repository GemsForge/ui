# @gemsforge/ui-tamagui

## 0.1.5

### Patch Changes

- **Visible change through `@gemsforge/tokens` 0.7.0:** control corners (`--r-ctl`) go from 10px to 6px in every theme, client themes included, and in GemsForge dark mode the forest band, featured cards and inverse areas get a 4px `--accent` top edge. To keep the old corner, set `--r-ctl: 10px` on your theme's element.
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
