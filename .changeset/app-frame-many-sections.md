---
'@gemsforge/ui': minor
'@gemsforge/tokens': minor
---

AppShell fits an app with many sections (#130): grouped navigation (the sections variant) with a menu drawer below 900px instead of the tab bar, a sticky top bar whose page-actions slot pages fill with the new `AppShellActions`, and a full-screen mode that hides and restores the navigation by button or Esc. `components.css` adds the `.gf-shell--sections`, `.gf-shell--full` and drawer rules. Apps with five or fewer flat destinations render as before.
