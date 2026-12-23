---
'@gemsforge/tokens': minor
'@gemsforge/ui-tamagui': patch
---

Content, highlight and code colours (#157): `--text-<name>` and `--highlight-<name>` for mint, gold, blue, green, purple, orange, red and gray, and `--code-*` colours for code blocks. Every theme gets light and dark defaults from `tokens/content.json` and may override any of them; the build checks them at 4.5:1. They are in `tokens.css`, `themes/*.css`, `tokens.json`, the DTCG file, the Tamagui themes (`textMint`, `codeBg`, …) and the catalog. The Tamagui GemsForge sub-themes now carry them too.
