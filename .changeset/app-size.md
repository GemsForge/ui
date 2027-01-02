---
"@gemsforge/tokens": minor
"@gemsforge/ui": minor
---

**The default size is smaller (#289).** Text is 14px, page titles 24 to 30px, spacing is tighter, and controls are 36px with a mouse and 44px on touch screens and below 600px. From 900px, `AppShell` fills the window: the header stays in view, and the navigation and `main` scroll inside themselves, so a router must reset `main` instead of the window.

To keep the earlier sizes, for a marketing or long reading page, set `data-size="large"` on `<html>`. The MUI themes follow the new default; the Tamagui adapter for phone apps is unchanged. New token: `--target-touch` (44px).
