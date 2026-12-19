---
'@gemsforge/ui': minor
'@gemsforge/tokens': minor
---

Add the project notebook parts: `StatusTable` (`.gf-status-table`), `SlotTree` (`.gf-slot-tree`) and `Term` (`.gf-term`), plus the `neutral` tone (`.gf-st-neutral`) beside ok, watch and broken (#149).

Add a compact size: `.gf-compact` on a part or any container (or `density="compact"` on StatusTable, SlotTree, Term, StatusPill, StatTile and StatusCard) steps text down to 14px, keeps slot chips on one line and uses 24px targets (WCAG 2.2 AA) instead of 44px, for dense desktop pages such as a project notebook. Contracts allow a 24px target only for a size named `compact`.
