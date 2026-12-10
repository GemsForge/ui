---
'@gemsforge/ui': patch
---

Theme fixes from the #34 review: `ThemeProvider` saves only a user's own choice (from `setTheme`, `setMode`, `ModeSwitch` or `ThemeSelect`) and never writes the defaults or a fallback on mount, so users who have not chosen keep following the app's defaults. `deriveAccentTokens` throws for a translucent colour (`#rrggbbaa` with alpha below 1), whose contrast would pass on paper but not on screen, and drops an opaque `ff` alpha.
