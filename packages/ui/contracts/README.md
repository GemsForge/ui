# Component contracts

Every component in `@gemsforge/ui` is described by a contract before it is built. Agents, the catalog and tests read the same file, so they agree on what a component is. One JSON file per component: `<Name>.contract.json`, named after the component.

`npm run check` validates every contract and fails when a folder in `src/components/` has no valid contract of the same name. CI runs it through `npm run verify`.

## Base contract

A **base** contract (`"layer": "base"`) describes a plain component any app could use. Every field is required unless marked optional.

| Field | What it decides | Form |
|---|---|---|
| `name` | Component name | PascalCase, same as the file name |
| `layer` | Base or GemsForge variant | `"base"` |
| `purpose` | When to use it, and when not to | `{ "use", "avoid" }`; `avoid` says what to use instead |
| `element` | HTML element, and when it changes | `{ "default": "button", "when": [{ "condition", "element" }] }` (`when` optional) |
| `accessibility` | Role, accessible name, ARIA and the checklist items it satisfies | `{ "role", "name", "aria": [{ "attribute": "aria-…", "when" }], "checklist": ["contrast", "keyboard", …] }` (`aria` optional). `checklist` lists ids from the [accessibility checklist](../docs/accessibility.md) (`accessibility/checklist.json`); a contract with `sizes` must list `target-size`, one with motion `reduced-motion`, one with `keyboard` keys `keyboard` |
| `variants` | Visual styles | `{ "options": ["solid", …], "default" }` |
| `tones` | Meaning | `{ "options": ["primary", …], "default" }` |
| `sizes` | Height with a mouse, and target on a touch screen, in px | `{ "options": [{ "name", "height", "target" }], "default" }`; `target` is at least 44, or 24 for a size named `compact` (the opt-in `.gf-compact` density, WCAG 2.2 AA 2.5.8). Optional only for something that is not itself a control: a container (Card, Dialog), whose controls follow their own contracts, or static text (Tag) |
| `props` | API, types, defaults | `[{ "name", "type", "description", "default"?, "required"? }]`; a required prop has no default |
| `states` | Every state that must be styled | Must include `default`, `focus-visible` and `disabled` |
| `slots` | Parts that can be replaced | `[{ "name", "description", "required"? }]` |
| `tokens` | Tokens it reads | `@gemsforge/tokens` names without `--` (`"r-ctl"`), or a family (`"space-*"`); unknown names fail |
| `keyboard` | Expected keys | `[{ "keys": ["Enter", "Space"], "action" }]` |
| `motion` | Animation and its reduced-motion fallback | `{ "effect", "reducedMotion" }`; `"none"` is a valid value |
| `do`, `dont` | Usage rules | Lists of sentences |
| `sources` | Optional: where the decisions came from | List of references |

Unknown fields fail, so a typo can't silently drop a rule.

## GemsForge variant

A **gemsforge** contract (`"layer": "gemsforge"`) extends one base contract and inherits everything from it. It may only:

- **narrow** `variants`, `tones` and `sizes` to a subset of the base options (`"narrow": { "variants": ["solid"] }`). If the base default is excluded, the default moves to the first allowed option.
- **add** `props`, `slots`, `states`, `tokens`, `keyboard`, `do` and `dont`. A prop or slot the base already defines can't be redefined.
- **replace** `motion` (for example, an effect that stops under reduced motion).

It needs `name`, `layer`, `extends` and its own `purpose`. It can't change the element or accessibility, and it can't extend another variant.

```json
{
  "name": "ShimmerButton",
  "layer": "gemsforge",
  "extends": "Button",
  "purpose": { "use": "The one call to action on a marketing page.", "avoid": "Forms and views with several main actions: use Button." },
  "narrow": { "variants": ["solid"], "tones": ["primary"] },
  "props": [{ "name": "effect", "type": "'shimmer'", "default": "shimmer", "description": "The moving highlight." }],
  "motion": { "effect": "A highlight sweeps across the button.", "reducedMotion": "none: the shimmer stops." }
}
```

## Using contracts in code

```js
import { checkContracts, checklist, loadContracts, resolveContract, validateContract, tokenNames } from '@gemsforge/ui/contracts';
import button from '@gemsforge/ui/contracts/Button.contract.json' with { type: 'json' };
```

- `validateContract(contract, { bases, tokens })` returns a list of readable errors (empty when valid).
- `checklist()` returns the accessibility checklist items (`id`, `title`, `wcag`, `rule`, `check`, `how`).
- `resolveContract(variant, bases)` returns the full contract a variant follows, with inherited, narrowed and added fields.
- `loadContracts(dir)` and `checkContracts({ contractsDir, componentsDir })` power `npm run check`.

## Contracts in this package

| Contract | Layer | Seeded from |
|---|---|---|
| [`Breadcrumb`](Breadcrumb.contract.json) | base | The portfolio Studio's breadcrumb (`.studio-crumbs`); `.gf-breadcrumb` in `@gemsforge/tokens`; #189 |
| [`Button`](Button.contract.json) | base | GemsForgeAPI `GemButton` and `COMPONENT_API.md`; `.gf-btn` in `@gemsforge/tokens` |
| [`Card`](Card.contract.json) | base | Tax client admin `Card`; `.gf-card` in `@gemsforge/tokens` |
| [`Dialog`](Dialog.contract.json) | base | Tax client admin `useConfirm` and `useDismissableLayer`; React Aria `ModalOverlay`/`Modal`/`Dialog`; `.gf-dialog` |
| [`Icon`](Icon.contract.json) | base | Tax client admin `Icon`; aura-logbook `PrismMark` (decorative by default); `.gf-icon` |
| [`IconButton`](IconButton.contract.json) | base | `@gemsforge/messenger` `IconButton` (#208); tax client admin `IconButton`; `.gf-icon-btn` and `.gf-tip` in `@gemsforge/tokens`; #239 |
| [`SegmentedToggle`](SegmentedToggle.contract.json) | base | Aura Logbook `SegmentedToggle`; `ModeSwitch` (#4); `.gf-segmented` in `@gemsforge/tokens`; #227 |
| [`Tag`](Tag.contract.json) | base | Tax client admin `Badge`; `.gf-badge` and `.gf-tag` |
| [`TagGroup`](TagGroup.contract.json) | base | Tax client admin `Chip` (removable filter); React Aria `TagGroup`; `.gf-tag-list` and `.gf-tag` |
| [`TextField`](TextField.contract.json) | base | GemsForgeAPI `GemField` / `GemTextField`; `.gf-field` and `.gf-input` in `@gemsforge/tokens` |
| [`BannerHeader`](BannerHeader.contract.json) | gemsforge (extends `Card`) | aura-logbook `ThemeBanner`; gem style picker G1; `.gf-banner` |
| [`GlowCard`](GlowCard.contract.json) | gemsforge (extends `Card`) | Gem style picker G1; aura-logbook `MoodStatCard`; `.gf-card--glow` and `.gf-card--accent` |
| [`PrismMark`](PrismMark.contract.json) | gemsforge (extends `Icon`) | Gem style picker G1; aura-logbook `PrismMark`; `.gf-prism-mark` |
| [`ProcessMap`](ProcessMap.contract.json) | base | "AI Workspace Jobs and Roles" dashboard map; dashboard kit status trio (`gemsforge-visuals`); `.gf-pmap` |
| [`BarList`](BarList.contract.json) | base | Dashboard kit (`gemsforge-visuals`, GemsForge/platform#105 and catalog #156); #120 |
| [`DayTimeline`](DayTimeline.contract.json) | base | Dashboard kit (`gemsforge-visuals`, GemsForge/platform#105 and catalog #156); #120 |
| [`SectionHeading`](SectionHeading.contract.json) | base | Dashboard kit (`gemsforge-visuals`, GemsForge/platform#105 and catalog #156); #120 |
| [`SectionNav`](SectionNav.contract.json) | base | Dashboard kit (`gemsforge-visuals`, GemsForge/platform#105 and catalog #156); #120 |
| [`StatTile`](StatTile.contract.json) | base | Dashboard kit (`gemsforge-visuals`, GemsForge/platform#105 and catalog #156); #120 |
| [`StatusCard`](StatusCard.contract.json) | base | Dashboard kit (`gemsforge-visuals`, GemsForge/platform#105 and catalog #156); #120 |
| [`StatusKey`](StatusKey.contract.json) | base | Dashboard kit (`gemsforge-visuals`, GemsForge/platform#105 and catalog #156); #120 |
| [`StatusPill`](StatusPill.contract.json) | base | Dashboard kit (`gemsforge-visuals`, GemsForge/platform#105 and catalog #156); #120 |
| [`StepList`](StepList.contract.json) | base | Dashboard kit (`gemsforge-visuals`, GemsForge/platform#105 and catalog #156); #120 |
| [`TimeBadge`](TimeBadge.contract.json) | base | Dashboard kit (`gemsforge-visuals`, GemsForge/platform#105 and catalog #156); #120 |
| [`WhoTag`](WhoTag.contract.json) | base | Dashboard kit (`gemsforge-visuals`, GemsForge/platform#105 and catalog #156); #120 |
| [`RenewalCountdown`](RenewalCountdown.contract.json) | base | "AI Workspace Jobs and Roles" renewal cards; dashboard kit; `.gf-renewal` |
| [`Workspace`](Workspace.contract.json), [`EditSurface`](EditSurface.contract.json), [`EditableText`](EditableText.contract.json) | base | Portfolio Studio `WorkspaceOutline`; the tax client admin's utility pages and email editor; `.gf-workspace`, `.gf-edit-surface` and `.gf-editable`; #292 |
| [`NextUp`](NextUp.contract.json), [`FlowMap`](FlowMap.contract.json), [`ItemLabel`](ItemLabel.contract.json), [`KindIcon`](KindIcon.contract.json), [`Initials`](Initials.contract.json), [`AppLogo`](AppLogo.contract.json), [`WorkBoard`](WorkBoard.contract.json) | base | The owner's default look picks, 1 Jan 2027 (`design/DESIGN-BRIEF.md`); logos from simple-icons 13 (CC0); #301 |
| [`SettingsLayout`](SettingsLayout.contract.json) | base | Layout templates (#10); `.gf-settings` in `@gemsforge/tokens`; #186 |

Button, TextField, Dialog and TagGroup are built on React Aria Components (owner decision, 7 Dec 2026); their contracts name the React Aria parts in `accessibility` and `sources`.

Variant, tone and size options in these contracts are **proposed** defaults for #7 and #8, not owner decisions. Change them here, before the component is built.
