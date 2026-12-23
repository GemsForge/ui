# @gemsforge/dev-console

## 0.2.1

### Patch Changes

- 73d308d: Squarer control corners (#65): `--r-ctl` is 6px (was 10px) in every theme, client themes included, so buttons, fields and other controls match the precise mood. The MUI `shape.borderRadius` and the Tamagui `ctl` and `gfCtl` radii follow. Card, panel and pill corners are unchanged. To keep the old corner, set `--r-ctl: 10px` on your theme's element.

## 0.2.0

### Minor Changes

- 20a9163: Keep the active synthetic test client: after a sign-in the console shows "Signed in as <label>" and keeps the select on that client across reloads, and clears it when the app's `isSignedIn` returns false (#141). Only the client's id and label are stored, never the token.

## 0.1.0

### Minor Changes

- a782140: The shared dev console (#80). `@gemsforge/dev-console` is a framework-free `<gf-dev-console>` element that shows an app's health, its services (state, PID, port, uptime, restarts, with start, stop and restart), git branch and ahead/behind `origin/staging` and `origin/master`, and a synthetic test-client switcher that hands the app a session token through `gf-dev-session`. It renders only what the server offers. `@gemsforge/dev-companion` provides `gf-dev`, which starts an app's services from `gemsforge.dev.json` and answers the console on loopback only with a per-run token, a Vite proxy helper, and a `./hosted` entry for FIT/staging Pages Functions that offers health and test sign-in and contains no process, git or file code.

## 0.0.0

Not yet released. The first release is 0.1.0 (#80).
