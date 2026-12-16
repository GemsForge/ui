# @gemsforge/dev-companion

## 0.1.0

### Minor Changes

- a782140: The shared dev console (#80). `@gemsforge/dev-console` is a framework-free `<gf-dev-console>` element that shows an app's health, its services (state, PID, port, uptime, restarts, with start, stop and restart), git branch and ahead/behind `origin/staging` and `origin/master`, and a synthetic test-client switcher that hands the app a session token through `gf-dev-session`. It renders only what the server offers. `@gemsforge/dev-companion` provides `gf-dev`, which starts an app's services from `gemsforge.dev.json` and answers the console on loopback only with a per-run token, a Vite proxy helper, and a `./hosted` entry for FIT/staging Pages Functions that offers health and test sign-in and contains no process, git or file code.

## 0.0.0

Not yet released. The first release is 0.1.0 (#80).
