# @gemsforge/messenger

**One messenger for every GemsForge site.** The rules and the API live here, so an improvement made once reaches every site that installs it. Each site keeps its own database, email service and sign-in.

**Status:** core, server (#206) and screens (#207), marked `private`, so it is never published yet. Templates and quick replies (#208) come next. The whole plan is in [#205](https://github.com/GemsForge/ui/issues/205).

## What is in it

| Import | Use it for |
|---|---|
| `@gemsforge/messenger` | The contracts and the rules: grouping, statuses, search, sorting. Safe in a browser |
| `@gemsforge/messenger/server` | `createMessenger()`: the API, incoming messages, mailbox sync and trash clean-up. Runs in a Cloudflare Worker, with no framework |
| `@gemsforge/messenger/react` | `<Messenger>`: the list, search, filters, conversation, notes, next action and reply box. React 18 or 19 |
| `@gemsforge/messenger/styles.css` | The screens' styles, made from `@gemsforge/tokens` only |
| `@gemsforge/messenger/testing` | An in-memory store, and the tests every site runs against its own store |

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
  features: { replies: true, notes: true, nextActions: true, trash: true, spam: true },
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
- **Scheduled jobs:** call `messenger.sync()` to read the mailbox, and `messenger.purgeTrash()` to delete what has been in the trash for 30 days (`settings.trashDays`). Nothing does this by itself.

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
  channelNames={{ form: 'Contact form', email: 'Email' }}
  words={{ send: 'Send reply', statuses: { 'needs-reply': 'Waiting' } }}
/>
```

| Prop | What it does |
|---|---|
| `basePath` | Where the API is mounted (default `/api/messenger`) |
| `title` | The page's h1. Leave it out when the page has one |
| `words` | The site's own words; the rest keep their defaults (`DEFAULT_WORDS`). `{name}` and `{count}` are filled in |
| `channelNames` | Names for the site's channels |
| `connectHref` | Where the owner connects email |
| `locale` | Language for dates, for example `en-GB` |

- **Colors and fonts** come from the site's theme. No name, logo or brand color is built in. **Example:** put `data-theme="espresso"` on the page, or on `<Messenger>` itself.
- **Features** come from the server's `features`, so nothing is set twice. One that is off isn't shown.
- **Layout** follows the space the messenger gets, not the window. From 720px the list stays on the left and the conversation opens on the right; below that, one shows at a time with **Back**. From 960px the statuses move into their own column.
- **Height:** it fills the window below a normal header. **Example:** for a taller header, set `--msgr-height: calc(100dvh - 12rem)` on it.
- **Keyboard:** the list is one Tab stop. Arrows move, Enter opens, and Back returns to the same row.
- **See it** in the Storybook catalog under *Messenger*, with synthetic people and the real API handler over an in-memory store.

**Adding it to a site that already has its own CSS:**

- **Has its own tokens file** made from `@gemsforge/tokens`? Keep it and skip `tokens.css`. Loading both changes the site's colors and sizes.
- **Load the site's CSS last.** The shared styles sit in cascade layers, so the site's own rules win wherever it has one.
- **Check plain paragraphs.** `components.css` removes the space above a `<p>` that has no rule of its own. **Example:** add `p { margin-block: 1em }` to the site's CSS to keep it as it was.

## The rules

- **One conversation per person:** by email, then phone, then the single message. **Example:** `Ada@Example.com` and `ada@example.com` are one conversation; `(555) 010-0123` and `555.010.0123` are another.
- **Email wins over phone:** a message with both groups by email. It isn't joined to a message that has only the phone number.

| Status | Set when |
|---|---|
| New | They wrote and nobody has opened it. A new message also reopens a closed conversation |
| Needs reply | It was opened, and they wrote last |
| Replied | You wrote last, here or from your mailbox. A quick "got it" (`ack`) doesn't count |
| Closed | You closed it |
| Spam | You marked it. Later messages from that person arrive as spam |

- **Phone-only contacts** can hold notes and a next action, but can't be emailed.

## API

**Paths** start at `settings.basePath` (default `/api/messenger`). `:key` is a conversation's `key`, URL-encoded.

| Request | Does | Feature |
|---|---|---|
| `GET /conversations` | List. Filters: `status` (or `all`), `topic`, `channel`, `q`, `since`, `until`, `sort` (`recent`, `oldest`, `name`, `waiting`), `trash=1`, `cursor` | `trash` for `trash=1` |
| `GET /conversations/:key` | One conversation with its timeline (`?trash=1` for one in the trash) | |
| `POST /conversations/:key/open` | New becomes Needs reply | |
| `PATCH /conversations/:key/status` | `{ status }` | `spam` for spam |
| `POST /conversations/:key/notes` | `{ text }` | `notes` |
| `PUT /conversations/:key/next-action` | `{ text }`; empty clears it | `nextActions` |
| `POST /conversations/:key/replies` | `{ text, subject?, kind? }`; `kind` is `reply` or `ack` | `replies` |
| `POST /conversations/:key/trash` and `/restore` | Into the trash, and back | `trash` |
| `DELETE /conversations/:key?trash=1` | Deletes one trashed conversation for good | `trash` |
| `DELETE /trash` | Empties the trash | `trash` |

- **Email connection:** the list and the conversation both say `emailConnected`.
- **Spam** is left out of the list unless you ask for `status=spam` or `status=all`.
- **Long lists:** the list is built from the newest 2,000 messages (`settings.scanLimit`). When there are more, the answer says `truncated: true`, so the screen can say so.

## Write a store

**The contract** is `MessengerStore` in [`src/types.ts`](src/types.ts). A site keeps its own tables and names; the store translates them.

- **Times** are ISO 8601 in UTC with milliseconds, for example `2026-01-05T09:00:00.000Z`.
- **Lists of ids** can be long. Split them when the database limits bound values (D1 allows 100).
- **Prove it** with the shared tests, on an empty test database and never on real data:

```js
import { test } from 'node:test';
import { storeTests } from '@gemsforge/messenger/testing';

for (const { name, run } of storeTests(() => createSiteStore(emptyTestDatabase()))) test(name, run);
```

- **Tables without phone numbers, or without a next action?** Say so, and leave the feature off: `storeTests(createStore, { phoneContacts: false, nextActions: false })`.

## Develop

`npm run build -w @gemsforge/ui` once (the screens use its types), then `npm run build -w @gemsforge/messenger` and `npm test -w @gemsforge/messenger`. The tests use the built `dist/`.
