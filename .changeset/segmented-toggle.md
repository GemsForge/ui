---
'@gemsforge/ui': minor
'@gemsforge/tokens': minor
---

New `SegmentedToggle` component (#227): two to four exclusive choices side by side, in a named group with `aria-pressed` on each button. `ModeSwitch` now renders it, with the same markup as before. `.gf-segmented` buttons get a 44px click area (they still look 36px high), and wrapped rows sit 8px apart instead of 2px so those areas don't overlap. The chosen option now also shows in forced colours (Windows contrast themes).
