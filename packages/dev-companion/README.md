# @gemsforge/dev-companion

The local side of the GemsForge dev console (#80). `gf-dev` starts an app's services, keeps track of each one's PID, port, uptime, restarts and exit code, reads git status against the release branches (`staging`, `master`; platform decision 0002), and answers the [`<gf-dev-console>`](../dev-console/README.md) element on **loopback only**. A separate `./hosted` entry serves FIT/staging sites with health and synthetic test-client sign-in, and nothing else.

Status: **0.1.0, first release** (not yet published). Aura Logbook adopts it first.

## Add it to an app

1. Install: `npm install -D @gemsforge/dev-companion @gemsforge/dev-console` (GitHub Packages, see the [root README](../../README.md#install)).
2. Commit a `gemsforge.dev.json` at the repository root:

   ```json
   {
     "$schema": "./node_modules/@gemsforge/dev-companion/schema.json",
     "app": "Example App",
     "services": [
       { "id": "api", "label": "API", "command": ["dotnet", "run", "--project", "Example.Api"], "port": 5100, "health": "/health" },
       { "id": "web", "label": "Web", "command": ["npm", "run", "dev", "--prefix", "web"], "port": 5173, "origin": true }
     ],
     "testClients": { "loginPath": "/api/auth/login" }
   }
   ```

3. Point `npm run dev` at `gf-dev`.
4. Proxy the console's routes from the dev server. In Vite:

   ```js
   import { gemsforgeDevProxy } from '@gemsforge/dev-companion/vite';
   export default defineConfig({ server: { proxy: { ...gemsforgeDevProxy(), /* your other proxies */ } } });
   ```

   Under plain `vite` it adds nothing.
5. Mount the console in development builds only (see the dev-console README) and handle `gf-dev-session`.
6. Optional: list synthetic test clients in the Git-ignored `.gemsforge/dev-clients.local.json` (`{ "clients": [{ "id", "label", "email", "password" }] }`). Labels must say "Test" or "Synthetic"; addresses must be at `example.test` or `example.com` unless `emailDomains` says otherwise. Add the file to `.gitignore`.

A runnable synthetic example is in [`example/`](example/): from this package, `node bin/gf-dev.mjs --root example`, then open http://127.0.0.1:5199.

## Config reference

| Field | Default | Meaning |
|---|---|---|
| `app` | required | Name shown in the console |
| `environment` | `DEV` | Local environment label |
| `controlPort` | `58408` | Loopback port of the companion; `GF_DEV_CONTROL_PORT` overrides it |
| `routePrefix` | `/__gf_dev` | Route the page calls; Aura keeps `/__aura_dev` |
| `services[]` | required, 1 to 8 | `id`, `label`, `command` (program and arguments), optional `cwd` (relative), `env`, `port`, `health` (path), `origin` (the dev server that serves the page) |
| `git` | `{ "remote": "origin", "compare": ["staging", "master"] }` | `false` turns git status off |
| `testClients` | off | `loginPath` (required), `service` (defaults to the first non-origin service with a port), `tokenField` (`token`), `localFile`, `hostedSecret` (`GF_DEV_TEST_CLIENTS_JSON`), `count`, `emailDomains` |
| `hosted` | `GF_DEV_ENV` in `FIT`, `STAGING`; flag `GF_DEV_TOOLBAR_ENABLED`; health `/health` | `envVar`, `allow` (never production), `flagVar`, `healthPath` |

Invalid config stops `gf-dev` with a message naming the field. Children get `GF_DEV_CONTROL_PORT`, `GF_DEV_CONTROL_TOKEN` and `GF_DEV_PREFIX`; those names are reserved.

## Hosted FIT/staging sites

```ts
// functions/_lib/devConsole.ts (Cloudflare Pages Functions)
import { createHostedConsole } from '@gemsforge/dev-companion/hosted';
import config from '../../gemsforge.dev.json';
export const devConsole = createHostedConsole({ config, callApi: (env, path, init) => callMyApi(env, path, init) });
// functions/__gf_dev/status.ts:      export const onRequestGet = devConsole.status;
// functions/__gf_dev/test-clients.ts: export const onRequestGet = devConsole.testClients;
// functions/__gf_dev/test-login.ts:   export const onRequestPost = devConsole.testLogin;
```

`callApi` reaches the app's own API and adds any server-side credentials (for example Access service tokens). Set the environment variable named by `hosted.envVar`, the flag, and the test-client secret in the hosted **Preview/FIT** environment only.

## Why process controls can't reach a hosted site

1. **No code to ship.** Process, git and file code live only in the Node entry. `./hosted` imports nothing but `config.mjs`; a test fails if either file gains a `node:` import, `child_process`, `process.kill`, `spawn` or `execFile`.
2. **Loopback only.** The server binds `127.0.0.1` and refuses any non-loopback peer.
3. **Per-run token.** `gf-dev` makes a random token each run and gives it only to its children. The Vite proxy adds it on the server side, so a browser never holds it; requests without it are refused.
4. **Host and Origin checks.** The proxy forwards the page's host; the companion refuses non-loopback hosts (DNS rebinding) and any Origin other than the origin service's. Every POST must carry an Origin.
5. **Fixed actions on owned processes.** Requests can only say `start`, `stop` or `restart` for a configured service id, or `fetch`. The companion signals only process groups it spawned (`taskkill /T` on Windows). It never takes a command, path or URL from a request.
6. **Stray port holders, by port only.** When a service isn't running from the console but its configured port has a listener (a dev server left from an earlier run or another terminal), the console shows that process's PID and name and offers **End process** after a confirm. The request names the service and the PID it showed; the companion ends it only if that PID still listens on that configured port, and never the companion, its parent or a process it started. Lookup uses fixed commands: `lsof` (then `ss` on Linux), or `netstat` and `tasklist` on Windows. Ending is SIGTERM, then SIGKILL after 3 seconds if the port is still held (`taskkill /F` on Windows).
6. **Hosted refusal.** Every hosted route is a 404 unless the environment is allowed, the flag is `true`, and the name doesn't start with "prod".

Logs carry service output and state changes only, never request bodies, credentials or tokens.

## Limits

- Windows stop uses `taskkill /T /F` and starts services through a shell (for `npm.cmd`); not yet verified on Windows.
- Git status is cached for five seconds; `fetch` only fetches the compared branches.
