# @gemsforge/messenger

**One messenger for every GemsForge site.** The rules and the API live here, so an improvement made once reaches every site that installs it. Each site keeps its own database, email service and sign-in.

**Status:** core, server (#206), screens (#207), templates, quick replies, trash and branded replies (#208), drafts (#215), deleting one message (#216), new messages without reloading (#218), saying when the sign-in ended (#230), the owner's inbox with its labels (#209; no site has a mailbox for it yet), several at once and keyboard shortcuts (#210), writing to someone first (#217), files (#219; no site has a mailbox for it yet), previewing a template (#258). Published since 0.1.0 (#256). The whole plan is in [#205](https://github.com/GemsForge/ui/issues/205).

## What is in it

| Import | Use it for |
|---|---|
| `@gemsforge/messenger` | The contracts and the rules: grouping, statuses, search, sorting. Safe in a browser |
| `@gemsforge/messenger/server` | `createMessenger()`: the API, incoming messages, mailbox sync, branded emails, automatic replies and trash clean-up. Runs in a Cloudflare Worker, with no framework |
| `@gemsforge/messenger/react` | `<Messenger>`: the list, search, filters, conversation, notes, next action, reply box, templates and trash. React 18 or 19 |
| `@gemsforge/messenger/styles.css` | The screens' styles, made from `@gemsforge/tokens` only |
| `@gemsforge/messenger/testing` | In-memory stores, mail and mailbox, and the tests every site runs against its own |

## How it connects

```mermaid
flowchart LR
  F[Contact form] -- receive --> M[Messenger]
  B[Mailbox] -- sync --> M
  S[Owner's screens] -- API, after sign-in --> M
  M -- store --> D[(Site's database)]
  M -- outgoing --> E[Site's email service]
```

**Caption:** the package holds the rules; everything outside the middle box belongs to the site.

## Set it up

**Example** (synthetic):

```js
import { createMessenger } from '@gemsforge/messenger/server';

const messengerFor = (env) => createMessenger({
  store: createSiteStore(env.DB),
  signIn: async (request) => ((await isOwner(request)) ? 'allowed' : 'signed-out'),
  features: { replies: true, notes: true, nextActions: true, trash: true, spam: true, templates: true, quickReplies: true },
  templates: createSiteTemplates(env.DB),
  look: { name: 'Example Studio', logo: { src: 'https://example.com/logo.png' }, colors: { band: '#1f3d36' }, contact: { name: 'Robin Example', phone: '(555) 010-0199' } },
  outgoing: { send: async ({ to, subject, text, html }) => ({ sourceRef: await sendEmail(env, { to, subject, text, html }) }) },
});

export default {
  async fetch(request, env) {
    return (await messengerFor(env).handle(request)) ?? siteRoutes(request, env);
  },
  async scheduled(_event, env) {
    await messengerFor(env).purgeTrash();
  },
};

// In the contact form's handler, after its own spam check:
await messengerFor(env).receive({ name: 'Ada Example', email: 'ada@example.com', topic: 'Question', text: 'Hello', channel: 'form' });
```

- **Sign-in:** `signIn` runs before anything else and must return exactly `'allowed'`. Any other answer is refused, and so is a site with no check.
- **Features:** each one is off until the site turns it on. The server refuses a feature that is off, whatever the screen shows.
- **Changes:** a write must come from the site's own origin. Add a local dev server with `settings.trustedOrigins`.
- **Email connection:** if the owner can lose the email account's connection, pass `emailConnected: async () => boolean`. While it is false the screens say so and the server refuses replies. Leave it out when email is always connected.
- **Scheduled jobs:** call `messenger.sync()` to read the mailbox, and `messenger.purgeTrash()` to delete what has been in the trash for 30 days (`settings.trashDays`). Nothing does this by itself. After that time a conversation can't be restored, even if the job hasn't run yet.

## The owner's inbox and its labels

**With a `mailbox`,** the owner's whole inbox shows in the messenger, and a label changed on either side shows on the other. The mailbox stays the home of every email and label. **Example** (synthetic):

```js
createMessenger({
  store: createSiteStore(env.DB), // with `labels`
  mailbox: createSiteMailbox(env),
  features: { labels: true },
  settings: { pickedLabel: 'Messenger' },
  signIn,
});
```

```mermaid
sequenceDiagram
  participant O as Owner
  participant M as Messenger
  participant B as Mailbox
  O->>M: ticks Invoices
  M->>B: changeLabels
  B-->>M: done
  M-->>O: shows Invoices
  O->>B: adds Family there
  M->>B: sync: changes since last time
  B-->>M: this email now has Family
```

**Caption:** the mailbox changes first and the messenger follows, so a change that failed never shows as done.

- **What shows:** email in the inbox, never the mailbox's own spam or trash, and not the Promotions, Social and Updates tabs (owner decision, 27 Dec 2026, [#209](https://github.com/GemsForge/ui/issues/209)). `settings.pickedLabel` names a label that shows an email whichever tab it is in, or when it is archived. Once an email is in the messenger it stays.
- **A label belongs to the conversation.** Ticking one puts it on every message of that person, also those in the trash, and on each of their emails in the mailbox; unticking takes it off all of them. A later email arrives with only the labels it has in the mailbox. **Example:** Ada wrote twice by email and once by the form. Ticking *Invoices* labels both emails there, and the form message only here.
- **Its look:** an outline and a tag in one of eight colors made from the site's accent, while a status is filled. The name is always there too. The messenger picks the color, and a label keeps it. It isn't the color the label has in the mailbox.
- **Changed on both sides?** Only the ticked label is sent, so one the owner added in the mailbox meanwhile stays. If both sides changed the same label, the mailbox decides.
- **When it fails,** the screen says so and offers **Try again** and **Dismiss**, also after you opened someone else. The messenger then reads what the mailbox really holds. If that fails too, the next sync puts it right.
- **New names and deleted labels** come over with the next sync, also on form messages.
- **Automatic replies** go only to form messages and to email with the picked label, never to email that shows because the inbox is connected. One to a form message starts its own email thread.
- **Picked after you answered it?** An email that shows only later arrives as Replied, with your answer, when you answered it in the same email thread.
- **Only labels change in the mailbox.** The messenger never deletes, archives or marks an email there. Take `mailbox` away and every email and label is still in it.
- **Safe to read:** email is shown as plain text, so no image loads and no code runs. The sender's real address is under the name, and a name that holds another address is replaced by the real one.

**Write a mailbox:** the contract is `Mailbox` in [`src/types.ts`](src/types.ts).

- **`changes(since)`** gives every email that arrived or whose labels, tab or place in the inbox changed, with a `cursor` for next time. Take the cursor before reading the emails. Include what the messenger changed itself.
- **Oldest first,** across the pages, with sent email in between. **Example:** Gmail lists the newest first, so list the ids, then read them from the end.
- **Every tab, archived email and deleted email** are reported too, with `category` and `place`. The messenger decides what shows.
- **`answers(threadRefs)`** gives what the owner sent in those threads, so an email that shows late arrives with its answer.
- **Two syncs at once** are fine. The one that falls behind notices, and reads the labels again.
- **Forgot what changed?** Gmail remembers about a week. Start from the beginning and set `restarted: true`; the labels of every email in the list are then looked up again.
- **`sourceRef`:** if `incoming` already stored email from this mailbox, keep the same ones and stop using `incoming`, or everything arrives twice.
- **Labels only:** Gmail's permission to change labels can also move email to the trash. Nothing in the contract asks for that, so don't build it.
- **Outlook** calls labels categories and puts them on email by name. Translate each name to its id.
- **Prove it** with `mailboxTests(() => ({ mailbox, owner }))`, over a stand-in for the email service. `owner` does what a person does in the mailbox itself. Never point it at a real one.

## Drafts in the owner's mailbox

**Save draft** puts a typed reply or a filled-in template in the owner's own mailbox, to finish or send from there. The screens show it when the site's `outgoing` has a `saveDraft`. **Example** (synthetic):

```js
outgoing: {
  send,
  saveDraft: async ({ to, subject, text, html, threadRef }) => ({ url: await createDraft(env, { to, subject, text, html, threadRef }) }),
},
```

- **Same email:** it is cleaned and gets the company look like a sent one, and goes in the same email thread when there is one.
- **The link:** `url` must be an `https:` address that opens the draft. It stays in the conversation's history.
- **The site's table:** the history line is an event of the kind `draft`. A table that limits its kinds must allow it, or the draft is saved without its line.
- **Still owed an answer:** a draft never marks a conversation Replied. That happens when the owner sends it and `messenger.sync()` finds it, so leave drafts out of what `incoming.fetch()` returns as `sent`.
- **Not for quick replies,** which would count as a real answer once sent from the mailbox.
- **When it fails,** throw, and never answer as if it worked. The shared tests can't check this for you. The typed words stay and the screen says so.

## Write to someone first

**`features: { newEmails: true }`** adds a **New email** button above the search: one address, a subject, and typed words or a template. The exact email is always shown before it can be sent. **Example** (synthetic):

```js
createMessenger({
  store: createSiteStore(env.DB), // with `newEmails`
  outgoing,
  features: { newEmails: true, templates: true },
  settings: { newEmailsPerHour: 10 },
  signIn,
});
```

- **One valid address** for each email. Two addresses, a name with an address, or a hidden character or line break in it are refused.
- **After sending** it shows as a conversation marked Replied. **Example:** you write to `noor@example.com`; the list shows *You: Hi Noor…* until Noor answers.
- **Their answer** joins the same conversation on a site that receives email, and marks it New. An answer from another address starts its own conversation.
- **Already in the list?** The check says *Joins your conversation with Grace Sample*. That conversation becomes Replied, also when it was Closed or Spam. The email starts a new email thread.
- **The limit** is 20 new emails an hour for the whole site; change it with `settings.newEmailsPerHour`. One that couldn't be sent counts too, and deleting a conversation gives nothing back. Replies aren't counted.
- **When it fails,** what was typed stays and the screen says it wasn't sent.
- **Replies are unchanged:** they go only to the conversation's own address.
- **Not saved until sent:** a new email lives only in the open page. It can't go to the mailbox as a draft.

## Files

**`features: { attachments: true }`** shows which files came with an email, downloads one when the owner asks for it, and lets them attach files to a reply. **Example** (synthetic):

```js
createMessenger({
  store: createSiteStore(env.DB), // keeps `files` on messages and replies
  mailbox: createSiteMailbox(env), // with `readFile`, and `files` on each email
  outgoing: { send, saveDraft, sendsFiles: true },
  features: { replies: true, labels: true, attachments: true },
  settings: { fileTypes: ['pdf', 'jpg', 'png'], maxFileBytes: 5_000_000 },
  signIn,
});
```

> **Before you turn it on:** files are **not scanned for viruses**. Email is also not a safe way to exchange tax papers, identity papers or anything else sensitive: use a secure client portal for those.

```mermaid
sequenceDiagram
  participant O as Owner
  participant M as Messenger
  participant B as Mailbox
  B-->>M: sync: names and sizes only
  O->>M: presses plan.pdf
  M->>M: checks sign-in, type and size
  M->>B: readFile
  B-->>M: the file
  M->>M: checks what is really in it
  M-->>O: saves it as plan.pdf
```

**Caption:** a file stays in the mailbox until the owner opens it, and the messenger never keeps a copy.

- **Allowed:** PDF, photos (`jpg`, `jpeg`, `png`, `gif`, `webp`, `heic`, `heif`) and Office files (`doc`, `docx`, `xls`, `xlsx`, `ppt`, `pptx`), up to 10 MB for all files of one reply and for each file opened here, and up to 20 files in a reply (owner decision, 27 Dec 2026, [#219](https://github.com/GemsForge/ui/issues/219)). A site can only be stricter; anything looser stops `createMessenger()` with an error.
- **Checked on the server:** the type by the last ending of the name and by what is in the file. **Example:** `plan.pdf.exe` is an `exe`, and a program renamed to `plan.pdf` is refused too. Old Office files can still hold macros; leave `doc`, `xls` and `ppt` out of `fileTypes` to refuse those.
- **Always saved, never shown:** a download can't run in the page. Only a signed-in owner gets one.
- **Not allowed here?** The name and size still show, with *Open it in your mailbox*.
- **Misleading names** are cleaned: hidden characters that turn text around, folders and line breaks go.
- **Sending:** files go with a typed reply, a template or a draft, never with a quick reply. A reply still needs words. When it fails, the text and the files stay. They live only in the open page until they are sent.
- **Not for new emails, automatic replies or contact forms.** A sent file is listed by name; open it in the mailbox.
- **Only email that arrives after** you turn it on shows its files.

**What the site adds:**

- **`readFile(sourceRef, fileId)`** in `mailbox` or `incoming` gives the file's bytes, or null when it is gone. Throw when the mailbox didn't answer. Leave it out and files are only named.
- **`files: [{ id, name, size }]`** on each received email, and `[{ name, size }]` on sent ones. The `id` must still work months later. **Example:** in Gmail use the `partId`, because `attachmentId` changes each time. Leave out pictures inside the text, such as a logo.
- **`sendsFiles: true`** in `outgoing`, once `send` and `saveDraft` put `files` (`name`, `type`, `bytes`) in the email. Without it nothing can be attached, so no file is ever lost silently.
- **Room for it:** a request can be a little over 10 MB. Email services add about a third to a file, so check that yours takes 14 MB.

## Delete one message

**Each message a person sent** has its own trash button; the rest of the conversation stays. **Undo** or the trash brings it back until its time has passed.

- **Stays:** replies, notes, drafts and history, also after the message is deleted for good. They move to a message that is left (`moveHistory` in the store), and come back with a restored message when the rest is in the trash too.
- **Worked out again:** status, preview, count and waiting time come from the messages that are left. **Example:** Ada was answered on Monday and wrote again on Tuesday. Without Tuesday's message, the conversation is Replied.
- **Restored later:** a message fits in again. **Example:** if you closed the conversation meanwhile, the restored message is closed too. That goes for everything of that person in the trash.
- **The only message:** the whole conversation moves to the trash.
- **The mailbox is never touched.** An emailed message keeps its copy there, and the screen says so. The next sync doesn't bring it back, as long as the store remembers the `sourceRef` of what it deleted.

## Emails in the company look

**Every email** the messenger sends, typed or saved, gets the site's `look`: a band with the logo and name, the words, then the contact details. Without a `look`, typed replies are plain.

| Part of `look` | Example (synthetic) |
|---|---|
| `name`, `logo` | `'Example Studio'`, `{ src: 'https://example.com/logo.png', width: 40, height: 40 }` |
| `colors` | `{ band: '#1f3d36', accent: '#1f5c4d', page: '#eef2ef' }`. Text on the band turns black or white, whichever reads better. Links use `accent`, or dark text when it is too pale; a link with its own color or background keeps it |
| `font`, `lang` | `'Georgia, serif'`, `'en'` |
| `contact` | `{ name, title, phone, email, website, address }`. Leave out what shouldn't show |
| `design` | The site's own HTML instead of the built-in layout, with `{{message}}` once, where the words go |

- **Templates:** the owner edits the email itself, in its look. Its code is never shown. A new one starts as Off, and only one that is On can be sent.
- **Details:** `{{first_name}}` is filled in for each person. One the site doesn't know, such as `{{visit_day}}`, is asked for before sending; `{{note?}}` may stay empty. Add your own with `details: () => ({ hours: 'Mon to Fri, 9 to 5' })`.
- **Known everywhere:** `first_name`, `name`, `email`, `phone`, `topic`, `message`, and from the look `business_name`, `contact_name`, `contact_title`, `business_phone`, `business_email`, `website`, `address`, `logo_url`.
- **Checked, then sent:** a template or quick reply is sent only with the `preview` code of the exact email the owner saw. If anything changed since, it is refused and shown again.
- **Preview:** the template editor's **Preview** shows the finished email with a made-up person filled in, saved or not. Details the site doesn't know are highlighted. Without a company look it says that only the words show (the word `previewBare`), and gives them space and a readable font on screen; the email itself doesn't change. Nothing is sent.
- **Test:** set `testTo: 'owner@example.com'` (or a function) and the editor offers **Send a test to me**. It goes only to that address, with a made-up person filled in, and isn't added to any conversation.
- **Quick replies** say "got it" and never mark a conversation Replied. Replace the built-in three with `quickReplies: [{ id, label, text }]`.
- **Automatic replies** need `features.autoReplies` and `autoRepliesOn`, which reads the owner's own switch. The site calls `messenger.autoReply({ to, text })` after `receive()`. It answers someone new, and not again within 24 hours. Call it once for each message. It returns `false` when nothing was sent, also when sending failed.

**Unsafe code:** the server reads the HTML and writes a new email from a short list of allowed tags, attributes and styles, on every preview and every send. Scripts, forms, frames, style sheets and links like `javascript:` are left out. The screens show emails in a sandboxed frame where nothing can run.

**Content security policy:** those frames follow the site's own policy, so it must allow `style-src 'unsafe-inline'` and `img-src https:` on the messenger's page. Without them an email shows without its styles or pictures; the sent email isn't affected.

## Show the screens

**Load the styles once,** in this order, then put `<Messenger>` on a page only the signed-in owner can open. **Example** (synthetic):

```tsx
import '@gemsforge/tokens/tokens.css';
import '@gemsforge/tokens/components.css';
import '@gemsforge/messenger/styles.css';
import { Messenger } from '@gemsforge/messenger/react';

<Messenger
  title="Messages"
  connectHref="/settings/email"
  signInHref="/sign-in"
  channelNames={{ form: 'Contact form', email: 'Email' }}
  words={{ send: 'Send reply', statuses: { 'needs-reply': 'Waiting' } }}
/>
```

| Prop | What it does |
|---|---|
| `basePath` | Where the API is mounted (default `/api/messenger`) |
| `title` | The page's h1. Leave it out when the page has one |
| `words` | The site's own words; the rest keep their defaults (`DEFAULT_WORDS`). `{name}`, `{count}` and `{date}` are filled in. `details` names the site's own details, and `reasons` the reasons shown beside a status in the history |
| `channelNames` | Names for the site's channels |
| `connectHref` | Where the owner connects email |
| `signInHref` | The site's sign-in page, for when the sign-in ends while the page is open. It opens in a new tab. Without it the notice offers **Reload page** |
| `links` | The site's own links for the open conversation, shown beside **Subject** and **Template**. **Example:** `links={({ email }) => (email ? [{ label: 'Invoices', href: '/invoices?to=' + encodeURIComponent(email) }] : [])}`. It is a function, so pass it from a client component |
| `replyTabs` | Shows **Reply**, **Private note** and **Send a template** as tabs above the box. The reply is laid out like an email, with **To** and **Subject** in view. A note and a reply keep their own text, so a note is never sent by mistake. Off unless set |
| `phoneIcons` | Below 720px of its own width, shows the lists, each row's status, the tabs and their **Send** as icons without the words. The counts stay, and screen readers still hear the names. Off unless set |
| `locale` | Language for dates, for example `en-GB` |
| `refreshSeconds` | Seconds between checks for new messages (default 60). `0` turns them off |

- **Colors and fonts** come from the site's theme. No name, logo or brand color is built in. **Example:** put `data-theme="espresso"` on the page, or on `<Messenger>` itself.
- **Features** come from the server's `features`, so nothing is set twice. One that is off isn't shown.
- **Layout** follows the space the messenger gets, not the window. From 720px the list stays on the left and the conversation opens on the right; below that, one shows at a time with **Back**. From 960px the statuses move into their own column.
- **Height:** it fills the window below a normal header. **Example:** for a taller header, set `--msgr-height: calc(100dvh - 12rem)` on it.
- **Keyboard:** the list is one Tab stop. Arrows move, Enter opens, and Back returns to the same row. A button that goes away when it is pressed, such as Close or the last More, passes the focus on to what comes next. With `features.batch` there are also [shortcuts](#several-at-once-and-shortcuts).
- **See it** in the Storybook catalog under *Messenger*, with synthetic people and the real API handler over an in-memory store.

**Adding it to a site that already has its own CSS:**

- **Has its own tokens file** made from `@gemsforge/tokens`? Keep it and skip `tokens.css`. Loading both changes the site's colors and sizes.
- **Load the site's CSS last.** The shared styles sit in cascade layers, so the site's own rules win wherever it has one.
- **Check plain paragraphs.** `components.css` removes the space above a `<p>` that has no rule of its own. **Example:** add `p { margin-block: 1em }` to the site's CSS to keep it as it was.

## Several at once, and shortcuts

**`features: { batch: true }`** puts a checkbox on every row and a bar above them: how many are selected, then **Labels**, **Close** and **Move to trash**. It also turns the shortcuts on. Off, neither is there.

- **One Undo** reverses the whole batch and nothing else. **Example:** you close Ada, Grace and Omar, then set Grace to *Replied*. Undo gives Ada and Omar their old status back; Grace stays *Replied*, and the screen says so.
- **When part of it fails,** the others are done and the line above the rows names who did not change. They stay selected, so you can try again.
- **Only what you see** can be selected. A search, filter or other view that hides a row also deselects it, for good. There is nothing to select in the trash.
- **While something is selected,** pressing a row selects it too, instead of opening it. Escape clears the selection.
- **Labels** shows a dash for a label only some of them have. Nothing is saved before **Apply**.

| Key | Does | Button |
|---|---|---|
| `J` `K` | Next and previous row | The rows themselves |
| `X` | Selects the row | Its checkbox |
| `L` | Labels | **Labels** |
| `R` | Opens the row and goes to the reply box | The row, then the reply box |
| `E` | Closes | **Close** |
| `#` | Moves to the trash | **Move to trash** |
| `?` | Lists the shortcuts | The keyboard icon above the rows |

- **What a key acts on:** the selected rows; with none selected, the row with the focus; otherwise the open conversation.
- **Never while typing,** in any field or in a template, and not when the focus is elsewhere on the site's page.
- **Turning them off:** the list of shortcuts has the switch. The browser remembers it (`localStorage`), so it is per device.

## New messages appear by themselves

**Every 60 seconds** while the page is visible, and at once when the owner comes back to it, the screens ask the site what changed.

- **Nothing moves:** rows change in place. New ones join the list only while it is at the top and nobody is using it; otherwise a **New messages** button shows them. **Example:** the owner is reading row 30 when Ada writes; row 30 stays where it is.
- **The open conversation** gets the new message too. Its place and any unsent text stay, and it stays New: a check never marks anything as read.
- **When a check fails** because the site can't be reached or has an error, nothing is said, and the wait doubles, up to eight times as long. A hidden page never asks.
- **Sorted another way?** Someone who writes from further down than what is loaded, or outside the filter, gets no button. If their conversation wasn't already New, the number of new messages goes up and it is announced. If it was, nothing says so until the list is loaded again.
- **What it costs:** each check reads the site's database like loading the list does. Only the answer is smaller when nothing changed. Raise `refreshSeconds` to read less.
- **Email takes longer:** it shows after the site's own `messenger.sync()` has read the mailbox.

## When the sign-in ends

**A notice above the messages** says the owner is signed out, at the next check or as soon as they do something. The next check is within a minute, or later while earlier ones failed. With `refreshSeconds` at `0` it shows only when they do something. **Example:** Robin's sign-in ends at noon with a reply half typed. By 12:01 the notice shows; Robin signs in in the new tab, comes back, and the notice is gone with the reply still there.

- **What stays:** the list, the open conversation and anything typed. Choosing another list while signed out shows only the notice until the sign-in is back.
- **What goes away by itself:** the notice, at the first check that works. One runs at once when the owner comes back to the page. This also runs where `refreshSeconds` is `0`, but only while signed out.
- **Reload page** asks first when something typed would be lost.
- **An account that may not read the messages** gets its own words, because signing in again as the same person won't help.
- **What your site must do:** let the messenger answer. `signIn` returns `'signed-out'` (a 401) or anything but `'allowed'` (a 403 on the list). A 401 for any other reason would show the notice wrongly.
- **Don't redirect the API to a sign-in page.** The messenger can't tell that page from a broken answer, so it says nothing. **Example:** leave `/api/messenger` out of the middleware that redirects signed-out visitors.

## The rules

- **One conversation per person:** by email, then phone, then the single message. **Example:** `Ada@Example.com` and `ada@example.com` are one conversation; `(555) 010-0123` and `555.010.0123` are another.
- **Email wins over phone:** a message with both groups by email. It isn't joined to a message that has only the phone number.

| Status | Set when |
|---|---|
| New | They wrote and nobody has opened it. A new message also reopens a closed conversation |
| Needs reply | It was opened, and they wrote last |
| Replied | You wrote last, here or from your mailbox, or you wrote first. A quick "got it" (`ack`) doesn't count |
| Closed | You closed it |
| Spam | You marked it. Later messages from that person arrive as spam |

- **Phone-only contacts** can hold notes and a next action, but can't be emailed.

## API

**Paths** start at `settings.basePath` (default `/api/messenger`). `:key` is a conversation's `key`, URL-encoded.

| Request | Does | Feature |
|---|---|---|
| `GET /conversations` | List. Filters: `status` (or `all`), `topic`, `channel`, `label`, `q`, `since`, `until`, `sort` (`recent`, `oldest`, `name`, `waiting`), `trash=1`, `cursor` | `trash` for `trash=1`, `labels` for `label` |
| `GET /conversations?rows=:n&open=:key&known=:version` | The first `rows` of the same list (at least a page), with the open conversation's row as `open`. Answers only `{ unchanged: true }` while its `version` is still the `known` one | |
| `GET /conversations/:key` | One conversation with its timeline (`?trash=1` for one in the trash) | |
| `POST /conversations/:key/open` | New becomes Needs reply | |
| `PATCH /conversations/:key/status` | `{ status }` | `spam` for spam |
| `POST /conversations/:key/notes` | `{ text }` | `notes` |
| `PUT /conversations/:key/next-action` | `{ text }`; empty clears it | `nextActions` |
| `PATCH /conversations/:key/labels` | `{ add, remove }`, lists of label ids. Changes the mailbox first. Answers with the `conversation` | `labels` |
| `POST /batch` | `{ keys, status }`, `{ keys, trash: true }` or `{ keys, labels: { add, remove } }`, for up to 50 conversations. Answers 200 with `done`, `failed` (`key` and `error` of each that did not change) and `undo` | `batch`, and `trash`, `labels` or `spam` |
| `POST /batch/undo` | `{ undo }` from that answer, whole or in part. The same answer, with an empty `undo`. What is in `failed` can be sent again | the same |
| `POST /labels` | `{ name }`. Makes a label in the mailbox, or answers with the one that has this name | `labels` |
| `GET /conversations/:key/messages/:id/files/:file` | One file that came with a message, to save (`?trash=1` for one in the trash). 404 when it is gone, 413 when it is too large, 415 for a type that isn't allowed | `attachments` |
| `POST /conversations/:key/replies` | Typed: `{ text, subject?, kind?, preview? }`; `kind` is `reply` or `ack`. Saved: `{ template, details?, preview }` or `{ quickReply, preview }` | `replies`, and `templates` or `quickReplies` |
| The same with files | A form (`multipart/form-data`): that body as JSON in `reply`, and each file in `files`. Also for `/drafts` | `attachments`, with `outgoing.sendsFiles` |
| `POST /conversations/:key/drafts` | The same body, except a quick reply or `ack`. Saves it in the owner's mailbox and answers with `url`. Sends nothing | the same, with `outgoing.saveDraft` |
| `POST /conversations/:key/preview` | The same body without `preview`. Answers with the exact email, what is missing and its `preview` code. Sends nothing | the same |
| `POST /conversations/:key/trash` and `/restore` | Into the trash, and back. `trash` answers with `at`; `/restore?at=` with that time brings back only what that call moved | `trash` |
| `POST /conversations/:key/messages/:id/trash` | One message into the trash. Answers with `at` and the `conversation` that is left, or null when it was the only one | `trash` |
| `POST /conversations/:key/messages/:id/restore` | One message back. Answers with the `conversation`, and with `trashed`: what is left in the trash, or null | `trash` |
| `DELETE /conversations/:key?trash=1` | Deletes one trashed conversation for good | `trash` |
| `DELETE /trash` | Empties the trash | `trash` |
| `POST /emails/preview` | `{ to, subject?, text }` or `{ to, subject?, template, details? }`; a typed `subject` wins over the template's. Answers with the exact email, what is missing, its `preview` code, and the `conversation` it joins, or null. Sends nothing | `newEmails`, and `templates` for one |
| `POST /emails` | The same body with `preview`, which is always needed. Sends it and answers with the `conversation`. 429 when the hour's limit is reached | the same |
| `GET /templates` | Every template, and the details that fill themselves in | `templates` |
| `POST /templates` | `{ name, subject?, body, format? }`; `format` is `text`, `html` or `page` (a whole email of its own, without the look) | `templates` |
| `POST /templates/preview` | `{ body, subject?, format? }`, shown for a made-up person | `templates` |
| `POST /templates/test` | The same body, sent to the site's `testTo` address only | `templates`, with `testTo` |
| `PATCH` and `DELETE /templates/:id` | Changes a template, or its `status` (`on`, `off`, `archived`); deletes it | `templates` |

- **Email connection:** the list and the conversation both say `emailConnected`.
- **Spam** is left out of the list unless you ask for `status=spam` or `status=all`.
- **Long lists:** the list is built from the newest 2,000 messages (`settings.scanLimit`). When there are more, the answer says `truncated: true`, so the screen can say so.

## Write a store

**The contract** is `MessengerStore` in [`src/types.ts`](src/types.ts). A site keeps its own tables and names; the store translates them.

- **Times** are ISO 8601 in UTC with milliseconds, for example `2026-01-05T09:00:00.000Z`.
- **Lists of ids** can be long. Split them when the database limits bound values (D1 allows 100).
- **Deleted emails** must not come back. When `deleteMessages` removes a row, keep its `sourceRef`, for example in a small table of its own that `insertMessage` and `insertReply` check.
- **Prove it** with the shared tests, on an empty test database and never on real data:

```js
import { test } from 'node:test';
import { storeTests } from '@gemsforge/messenger/testing';

for (const { name, run } of storeTests(() => createSiteStore(emptyTestDatabase()))) test(name, run);
```

- **Labels** are a part of the store, `labels`, needed only with a `mailbox`. It keeps the names, which message has which, and where the last sync stopped. `changeLabels` adds and removes; it never replaces the whole list, so two changes at once are both kept. `saveCursor(cursor, since)` saves only while the stored one is still `since`, in one statement. **Example:** `UPDATE … SET cursor = ? WHERE cursor IS ?`. Without a mailbox, leave it out: `storeTests(createStore, { labels: false })`.
- **New emails** are a part of the store too, `newEmails`, needed only with that feature. `claim(at, since, limit)` counts one more, in one statement. **Example:** `INSERT INTO new_emails (at) SELECT ?1 WHERE (SELECT COUNT(*) FROM new_emails WHERE at > ?2) < ?3`, and it worked when one row was added. Without the feature, leave it out: `storeTests(createStore, { newEmails: false })`.
- **Files** are details only, `files` on messages and replies, needed only with `attachments`. **Example:** a `files` text column that holds them as JSON. `findMessages` must then return each message's `sourceRef` too. Without the feature, leave it out: `storeTests(createStore, { files: false })`.
- **Keep `channel` as it is given.** A conversation the owner starts is held by a stored message with the channel `messenger:started`. A table that limits its channels must allow it; the screens never show it.
- **Templates** have their own small contract, `TemplateStore`, and their own tests: `templateStoreTests(() => createSiteTemplates(emptyTestDatabase()))`. Keep one table per site, so a change on one site can't reach another.
- **Drafts** have their own tests too: `draftTests(() => ({ mail, sent, drafts }))`, over a stand-in for the email service. `sent()` and `drafts()` return what it got. Never point it at a real mailbox.
- **Sending files** has its own tests: `fileTests(() => ({ mail, sent, drafts }))`, over the same stand-in. `mailboxTests` checks `readFile`; without it, use `mailboxTests(createInbox, { files: false })`.
- **Tables without phone numbers, or without a next action?** Say so, and leave the feature off: `storeTests(createStore, { phoneContacts: false, nextActions: false })`. Use `drafts: false` when there is no `saveDraft`.

## Develop

`npm run build -w @gemsforge/ui` once (the screens use its types), then `npm run build -w @gemsforge/messenger` and `npm test -w @gemsforge/messenger`. The tests use the built `dist/`.
