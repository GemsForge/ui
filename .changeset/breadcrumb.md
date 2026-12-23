---
'@gemsforge/ui': minor
'@gemsforge/tokens': minor
---

New `Breadcrumb` component (#189): the trail from the top level to the current page, in a named navigation landmark with an ordered list. The last item is marked with `aria-current="page"` and is never a link, links have 44px targets, and a long trail wraps on a phone. `renderLink` draws the links with a client router. `components.css` adds the `.gf-breadcrumb` rules.
