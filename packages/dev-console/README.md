# @gemsforge/dev-console

The GemsForge dev console (#80): one `<gf-dev-console>` element for any app (React, Tamagui web, plain HTML). It shows the app and environment, overall health, and, when the server offers them:

- **Services** (local only): state, PID, port, uptime and restarts, with Start, Stop and Restart.
- **Git** (local only): branch, last commit, uncommitted files, ahead/behind `origin/staging` and `origin/master`, and a Fetch button. Anything that needs a look (uncommitted files, behind or not fetched, last fetch over a day ago) is an amber chip with a "!", and the header counts them ("3 git warnings") so a collapsed console still shows it. Only being ahead of a release branch is normal and stays neutral.
- **Test data**: a synthetic test-client switcher.

It renders only the capabilities the server reports, so a hosted FIT/staging site shows health and test clients and never process controls. It is framework-free and uses Shadow DOM, so app styles can't leak in or out. Colours come from `@gemsforge/tokens` (GemsForge dark, generated into `src/palette.js`), so the console looks the same on top of any app theme.

Status: **0.1.0, first release** (not yet published). Pairs with [`@gemsforge/dev-companion`](../dev-companion/README.md).

## Use

Load it only in development or an explicitly enabled FIT build, so production bundles never include it:

```js
if (import.meta.env.DEV || import.meta.env.VITE_GF_DEV_CONSOLE === 'true') {
  await import('@gemsforge/dev-console/define');
  const devConsole = document.createElement('gf-dev-console');
  devConsole.setAttribute('prefix', '/__gf_dev');
  devConsole.isSignedIn = () => store.getState().auth.isAuthenticated;
  devConsole.addEventListener('gf-dev-session', ({ detail }) => {
    // detail = { token, client: { id, label } }. Clear user-scoped caches, store the token, load the user.
  });
  document.body.prepend(devConsole);
}
```

React (optional peer): `import { DevConsole } from '@gemsforge/dev-console/react'` and render `<DevConsole prefix="/__gf_dev" isSignedIn={…} onSession={…} />`, still behind a dev-only lazy import.

| Attribute or property | Default | Meaning |
|---|---|---|
| `prefix` | `/__gf_dev` | Route prefix the page's own origin answers |
| `poll-interval` | `2000` | Status poll in ms (minimum 1000); paused while the tab is hidden |
| `isSignedIn` (property) | `() => false` | When true, switching test client asks first; once set, false clears the active client |
| `gf-dev-session` (event) | | Fired after a synthetic sign-in; bubbles and crosses the shadow root |

The element never handles credentials: the server returns only the app's session token for the chosen synthetic client.

**Active test client (#141):** after a sign-in the console keeps the chosen client in the select and shows **Signed in as** *label* beside it, across page reloads. It remembers only the client's synthetic id and label in `localStorage` (one entry per `prefix`), never the token. It forgets the client when the app's `isSignedIn` returns false (the app signed out) or the server no longer lists that client. So `isSignedIn` must return true by the time your `gf-dev-session` handler returns.

**Example:** you pick *Test client A*; the app reloads to its dashboard and the console shows "Signed in as Test client A". You sign out in the app, and within one status poll (2 s) the line clears and the select reads "Choose a test client".

## Layout and accessibility

Collapsed, the console is one 37 px bar: toggle, app and environment, health, the latest status line and the branch (on phones: toggle, health and branch). Expanded, it adds one compact line per area: services (each with one Start/Stop toggle that follows its state, plus Restart), git, and the test-client switcher. On a 1280 px screen the expanded console is about 150 px tall, and it never takes more than 40% of the viewport (it scrolls inside beyond that). The collapse choice is remembered for the tab session.

A labelled `aside` landmark; a collapse toggle with `aria-expanded`; each area is a labelled group; each button is named for its service ("Stop API", "Restart API"); PID, port, uptime and restarts have a spoken label; a polite status line that becomes an alert for errors (kept for screen readers when the collapsed phone bar hides it); and a native modal `dialog` before switching a signed-in session or stopping the service that serves the page. Controls are at least 28 px. Verified with axe (no violations) at 1280 px and 390 px, expanded and collapsed, and a keyboard pass, using the synthetic example in `../dev-companion/example`.

## Develop

`npm run build -w @gemsforge/dev-console` regenerates `src/palette.js` from the tokens; `npm run check` fails when it is stale. Tests run the element in jsdom against a scripted server.
