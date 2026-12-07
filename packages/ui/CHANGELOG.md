# @gemsforge/ui

## 0.2.0

### Minor Changes

- 3f5d356: FocusLayout (#17): one main object with a slim rail, for screens where one thing leads. It is listed in the screen template registry.
- 8d3eb9c: Screen contracts (#16): `@gemsforge/ui/screens` validates a screen's layout template, regions, components (by library name and option), its loading, empty, error and success states, and breakpoints. The template registry ships as `@gemsforge/ui/screens/templates.json`; `npm run check` checks every `*.screen.json` next to its story.

### Patch Changes

- 5cb76de: devwiki screens: `Production` and `ProductionMobile` stories show the approved wireframes in the devwiki theme with no component changes; `docs/devwiki-production.md` lists the differences from the devwiki brief.
- Updated dependencies [5cb76de]
- Updated dependencies [3f5d356]
- Updated dependencies [8692359]
  - @gemsforge/tokens@0.3.0

## 0.1.0

### Minor Changes

- First published release (#47). React components styled by `@gemsforge/tokens`, written in TypeScript with typings (#39): component contracts and their checker (#2), the theme system (#4), base components built on React Aria Components (Button, TextField, Card, Dialog, Tag, TagGroup, #7), GemsForge variants (Icon, PrismMark, GlowCard, BannerHeader, #8), the form kit in `@gemsforge/ui/forms` with React Hook Form and Zod as optional peers (#9), layout templates (#10) and the accessibility checklist linked from every contract (#11).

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
