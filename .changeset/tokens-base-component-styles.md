---
"@gemsforge/tokens": minor
---

Add component styles for the @gemsforge/ui base components: button tones (outline, danger, block, pressed, loading spinner), field widths and required marker, quiet card, dialog, and removable tag (24px box with a centred hit area of at least 44px each way, a disabled style, and the `gf-tag-list` utility whose 20px gaps keep neighbouring hit areas apart). The interactive styles also follow React Aria Components' state attributes, which `@gemsforge/ui` renders: `data-pressed` (button press, keyboard included), `data-pending` (loading button, not dimmed), the dialog's `gf-dialog-overlay` backdrop with `data-entering`/`data-exiting` fade and rise (none under reduced motion), and the tag group (`gf-tag-group`; tags with `data-hovered`, `data-selected` and `data-disabled`; a `gf-tag__remove` button whose hit area covers the tag at 44px or more each way, and `gf-tag--selectable` tags with their own 44px area).
