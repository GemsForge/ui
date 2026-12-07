# @gemsforge/ui

Shared GemsForge web components. Every style comes from [`@gemsforge/tokens`](../tokens/README.md); components never hold their own colours.

**Status: contracts and theme system.** React 18 or 19 is a peer dependency. The package holds the [component contract format](contracts/README.md) with the first contracts (Button, TextField), and the [theme system](docs/theme.md) (`ThemeProvider`, `ThemeScript`, `ModeSwitch`, `ThemeSelect`, per-user accents). It is `private` and will not publish until it holds its first components.

Every component in `src/components/<Name>/` needs a valid `contracts/<Name>.contract.json`; `npm run check` fails otherwise.

| Story | What lands here |
|---|---|
| [#2](https://github.com/GemsForge/ui/issues/2) | The component contract format, with Button and TextField contracts (done) |
| [#4](https://github.com/GemsForge/ui/issues/4) | Theme system: provider, no-flash script, mode switch, theme selector, AA-safe accents (v0) |
| [#7](https://github.com/GemsForge/ui/issues/7) | Base components, extracted from the tax client admin set and restyled from tokens |
| [#9](https://github.com/GemsForge/ui/issues/9), [#10](https://github.com/GemsForge/ui/issues/10) | Form kit, layout templates |

When the first component ships, remove `"private": true` from `package.json` and add a changeset (see the [root README](../../README.md#releasing)).
