# @gemsforge/messenger

## 0.1.0

### Minor Changes

- First release (#205): one messenger for every GemsForge site. It holds the conversation rules, an API handler for a site's Worker, the React screens (`./react` and `styles.css`) and the tests a site runs against its own storage (`./testing`). A site keeps its own database, email service and sign-in, can add its own links to a conversation, and turns on what it uses: replies, drafts, attachments, templates, quick replies, automatic replies, notes, next actions, trash and spam.

### Patch Changes

- 1a16169: New `IconButton` component (#239): one icon, a required name, and a tooltip that shows that name on hover and keyboard focus. It comes with a border or without one (`variant="quiet"`), and is styled by the new `.gf-icon-btn` and `.gf-tip`. The messenger now uses it in place of its own; its tooltip stays open while the pointer is on it.
- Updated dependencies [d0b605c]
- Updated dependencies [1a16169]
  - @gemsforge/ui@0.9.0

## 0.0.1

### Patch Changes

- Updated dependencies [87a4edb]
  - @gemsforge/ui@0.8.0
