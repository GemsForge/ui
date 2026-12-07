# @gemsforge/ui

Shared GemsForge web components. Every style comes from [`@gemsforge/tokens`](../tokens/README.md); components never hold their own colours.

**Status: v0 components.** React 18 or 19 is a peer dependency. The package holds the [base components](docs/components.md) (`Button`, `TextField`, `Card`, `Dialog`, `Tag`, `TagGroup`; the interactive ones are built on React Aria Components, a dependency), the [component contract format](contracts/README.md) with a contract for each, and the [theme system](docs/theme.md) (`ThemeProvider`, `ThemeScript`, `ModeSwitch`, `ThemeSelect`, per-user accents). It is still `private`: publishing it is the owner's call.

Every component in `src/components/<Name>/` needs a valid `contracts/<Name>.contract.json`; `npm run check` fails otherwise.

| Story | What lands here |
|---|---|
| [#2](https://github.com/GemsForge/ui/issues/2) | The component contract format, with Button and TextField contracts (done) |
| [#4](https://github.com/GemsForge/ui/issues/4) | Theme system: provider, no-flash script, mode switch, theme selector, AA-safe accents (v0) |
| [#7](https://github.com/GemsForge/ui/issues/7) | Base components, designed from the tax client admin set, built on React Aria Components where interactive, and styled from tokens: Button, TextField, Card, Dialog, Tag, TagGroup (v0) |
| [#9](https://github.com/GemsForge/ui/issues/9), [#10](https://github.com/GemsForge/ui/issues/10) | Form kit, layout templates |

When the first component ships, remove `"private": true` from `package.json` and add a changeset (see the [root README](../../README.md#releasing)).
