# @gemsforge/ui

Shared GemsForge web components. Every style comes from [`@gemsforge/tokens`](../tokens/README.md); components never hold their own colours.

**Status: v0 components.** React 18 or 19 is a peer dependency. The package holds the [base components](docs/components.md) (`Button`, `TextField`, `Card`, `Dialog`, `Tag`, `TagGroup`; the interactive ones are built on React Aria Components, a dependency), the [layout templates](docs/layouts.md) (`AppShell`, dashboard, list and detail, settings, auth, first-run), the [Storybook catalog](docs/catalog.md) (every contract option in every theme and mode, a CI artifact), the [accessibility checklist](docs/accessibility.md) (WCAG 2.2 AA, linked from every contract and checked by axe in CI), the [form kit](docs/forms.md) (`@gemsforge/ui/forms`: `Form`, connected fields, error summary and sign-in, sign-up, settings and search templates; React Hook Form and Zod are optional peers), the [component contract format](contracts/README.md) with a contract for each, the [screen contract format](screens/README.md) (`@gemsforge/ui/screens`: a screen's template, regions, components, states and breakpoints, checked in CI; the devwiki screens and their [path to production](docs/devwiki-production.md) are its first use), and the [theme system](docs/theme.md) (`ThemeProvider`, `ThemeScript`, `ModeSwitch`, `ThemeSelect`, per-user accents). Published to GitHub Packages since [#47](https://github.com/GemsForge/ui/issues/47); see the [root README](../../README.md#install) to install it.

Every component in `src/components/<Name>/` needs a valid `contracts/<Name>.contract.json`; `npm run check` fails otherwise.

## Server-rendered apps (React Server Components)

- **Import it anywhere:** a server component (for example a Next.js App Router page) can import from `@gemsforge/ui` directly, with no local `"use client"` wrapper file ([#129](https://github.com/GemsForge/ui/issues/129)).
- **Server components:** parts without state or event handlers, such as `Card`, `Tag`, `BannerHeader`, `GlowCard`, `Icon`, the dashboard cards and the page layouts, render on the server and send no JavaScript.
- **Client components:** each module that uses hooks, context, event handlers, React Aria or React Hook Form starts with `'use client'`, which `tsc` keeps in `dist/`. The app's bundler loads those parts (`Button`, `Dialog`, `TagGroup`, `TextField`, `AppShell`, `ThemeProvider`, the form kit, …) on the client, and a server component can still render them.
- **Helpers:** pure functions and word lists such as `renewalStatus`, `checklistSummary`, `processMapReach` and `DEFAULT_TONE_WORDS` live in server-safe `helpers.ts` files, so a server component can call them.
- **Adding a component:** start its module with `'use client';` when it uses a client-only hook, context, an event handler or a client library. `test/server-components.test.mjs` fails otherwise, and it renders `Card`, `Tag` and `BannerHeader` under React's `react-server` build.

**Example:** a server page imports `{ BannerHeader, Card, Button }` from `@gemsforge/ui`. `BannerHeader` and `Card` render on the server; the `Button` inside the card hydrates on the client.

## Develop

The source is TypeScript (`src/**/*.ts`, `*.tsx`, strict mode). `tsc` compiles it to `dist/` (JavaScript, `.d.ts` typings and source maps); there is no bundler, and `dist/` is not committed. The package exports point at `dist/`, so build before you run anything that imports `@gemsforge/ui`:

| Command (in `packages/ui`) | What it does |
|---|---|
| `npm run build` | Compiles `src/` to `dist/`; fails on any type error |
| `npm run typecheck` | Type-checks without writing files |
| `npm run check` | Builds, then checks every component has a valid contract |
| `npm test` | Runs the tests on the built output, including a consumer file (`test/fixtures/consumer/app.tsx`) that type-checks the published typings |

From the repository root, `npm run verify` runs all of these. Each component exports its props type (`ButtonProps`, `DialogProps`, …) alongside the component.

| Story | What lands here |
|---|---|
| [#2](https://github.com/GemsForge/ui/issues/2) | The component contract format, with Button and TextField contracts (done) |
| [#4](https://github.com/GemsForge/ui/issues/4) | Theme system: provider, no-flash script, mode switch, theme selector, AA-safe accents (v0) |
| [#7](https://github.com/GemsForge/ui/issues/7) | Base components, designed from the tax client admin set, built on React Aria Components where interactive, and styled from tokens: Button, TextField, Card, Dialog, Tag, TagGroup (v0) |
| [#8](https://github.com/GemsForge/ui/issues/8) | GemsForge variants: Icon, PrismMark, GlowCard, BannerHeader (v0) |
| [#39](https://github.com/GemsForge/ui/issues/39) | TypeScript source with typings, compiled by `tsc` |
| [#9](https://github.com/GemsForge/ui/issues/9) | Form kit: Form, Field, FieldGroup, FormActions, ErrorSummary, templates (v0) |
| [#10](https://github.com/GemsForge/ui/issues/10) | Layout templates: AppShell, dashboard, list and detail, settings, auth, first-run (v0) |
| [#11](https://github.com/GemsForge/ui/issues/11) | Accessibility checklist: items, contract links, axe on every catalog story in CI |
| [#16](https://github.com/GemsForge/ui/issues/16) | Screen contracts: one per screen, next to its story, validated by `npm run check` |
| [#129](https://github.com/GemsForge/ui/issues/129) | Server components can import the package: `'use client'` on the client modules, server-safe helpers |

Add a changeset in every PR that changes what the package ships (see the [root README](../../README.md#releasing)).
