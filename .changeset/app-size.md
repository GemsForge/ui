---
"@gemsforge/tokens": minor
---

New opt-in app size (#289): `data-size="app"` on `<html>` gives compact type, spacing and controls (14px text, 24 to 30px page titles, 36px controls with a mouse and 44px on touch and phones). With it, `AppShell` fills the window from 900px: the header stays in view, and the navigation and `main` scroll inside themselves. Without the attribute nothing changes.
