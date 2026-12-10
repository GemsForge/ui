// Wireframes (GemsForge/ui#62): Storybook is the GemsForge wireframe tool. A wireframe is a screen built from
// the real components, reviewed in the grey Wireframe theme so layout is judged without brand colour.
// See docs/wireframes.md.

/** The Wireframe theme. A story or meta with these globals opens in it; the Mode toolbar still applies. */
export const wireframe = { theme: 'wireframe' } as const;
/** A phone-width story: the same screen at a 390px-class viewport. */
export const phone = { viewport: { value: 'mobile2' } } as const;
