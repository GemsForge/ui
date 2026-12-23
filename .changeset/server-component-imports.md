---
"@gemsforge/ui": patch
---

Let React Server Components import `@gemsforge/ui` (GemsForge/ui#129). Modules that use hooks, context, event handlers, React Aria or React Hook Form now start with `'use client'`, so `Card`, `Tag`, `BannerHeader` and the other stateless parts render on the server, and `Button`, `Dialog`, `TagGroup`, `TextField` and the rest stay client components. The pure helpers (`renewalStatus`, `checklistSummary`, `processMapReach`, `DEFAULT_TONE_WORDS`, …) moved to server-safe modules; their exports are unchanged.
