// ProcessMap's link walk (GemsForge/ui#98), kept out of the "use client" component module so a React
// Server Component can call it (GemsForge/ui#129).
import type { ProcessMapLink } from './index.js';

/** Every node joined to `id` by links, upstream and downstream, including `id`. */
export function processMapReach(links: readonly ProcessMapLink[], id: string): Set<string> {
  const up = new Set([id]);
  const down = new Set([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const { from, to } of links) {
      if (down.has(from) && !down.has(to)) {
        down.add(to);
        changed = true;
      }
      if (up.has(to) && !up.has(from)) {
        up.add(from);
        changed = true;
      }
    }
  }
  return new Set([...up, ...down]);
}
