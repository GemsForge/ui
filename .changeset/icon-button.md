---
'@gemsforge/ui': minor
'@gemsforge/tokens': minor
'@gemsforge/messenger': patch
---

New `IconButton` component (#239): one icon, a required name, and a tooltip that shows that name on hover and keyboard focus. It comes with a border or without one (`variant="quiet"`), and is styled by the new `.gf-icon-btn` and `.gf-tip`. The messenger now uses it in place of its own; its tooltip stays open while the pointer is on it.
