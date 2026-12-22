---
'@gemsforge/tokens': minor
'@gemsforge/ui-tamagui': patch
'@gemsforge/dev-console': patch
---

Squarer control corners (#65): `--r-ctl` is 6px (was 10px) in every theme, client themes included, so buttons, fields and other controls match the precise mood. The MUI `shape.borderRadius` and the Tamagui `ctl` and `gfCtl` radii follow. Card, panel and pill corners are unchanged. To keep the old corner, set `--r-ctl: 10px` on your theme's element.
