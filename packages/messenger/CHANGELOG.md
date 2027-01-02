# @gemsforge/messenger

## 0.3.1

### Patch Changes

- 5c243b2: The keyboard focus no longer drops to the page when Subject, Close, Clear selection, the last More, Cancel on a saved template or a Try again button goes away, and an email preview shows a focus ring (issue 283).
- Updated dependencies [324040f]
- Updated dependencies [2ea3126]
  - @gemsforge/ui@0.10.0

## 0.3.0

### Minor Changes

- 14cdf43: New `replyTabs` prop: Reply, Private note and Send a template as tabs above the box, each with its own text (issue 274). Off unless set.
- 7154452: New `phoneIcons` prop: on a phone the lists, row statuses, reply tabs and Send show their icon without the word, and keep their names for screen readers (issue 280). Off unless set. With `replyTabs`, the reply box grows with the words, starts two lines tall on a phone, and keeps Send in sight while someone writes.

### Patch Changes

- b7fc152: New messages always moves the focus to the first conversation, also when the list is checked again at that moment (issue 272).

## 0.2.1

### Patch Changes

- 2ef7095: Without a company look, the template editor and its Preview show the words with space and a readable font, and Preview says that only the words show (issue 266). Emails sent don't change.

## 0.2.0

### Minor Changes

- 0ac91b1: The template editor has a **Preview** (#258): the finished email in its look, with sample details filled in, for a saved or unsaved template. Nothing is sent.

### Patch Changes

- 92e8cd7: A template that ends in a detail can be continued: a click or End behind it puts the cursor there, instead of inside the label where keys did nothing (#260).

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
