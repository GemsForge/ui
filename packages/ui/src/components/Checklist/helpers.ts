// Checklist's summary words (GemsForge/ui#158), kept out of the "use client" component module so a React
// Server Component can call it (GemsForge/ui#129).
import type { ChecklistItem } from './index.js';

/** The folded line's words: "3 of 3 steps done". */
export function checklistSummary(items: ChecklistItem[], noun = 'steps'): string {
  const done = items.filter((i) => i.done).length;
  return `${done} of ${items.length} ${noun} done`;
}
