// @gemsforge/dev-console (GemsForge/ui#80). Import `./define` (or call defineDevConsole) once, only in
// development or an explicitly enabled FIT/staging build, then place <gf-dev-console> in the page.
import { GfDevConsole } from './element.js';

export { GfDevConsole, formatUptime, describeDrift, driftTone, describeFetched } from './element.js';

/** The element's tag name. */
export const TAG_NAME = 'gf-dev-console';

/** Registers <gf-dev-console> once; safe to call more than once. */
export function defineDevConsole(registry = globalThis.customElements) {
  if (registry && !registry.get(TAG_NAME)) registry.define(TAG_NAME, GfDevConsole);
}
