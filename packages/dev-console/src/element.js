// <gf-dev-console>: the shared GemsForge dev console (GemsForge/ui#80). Framework-free, rendered in Shadow
// DOM so app styles can't leak in or out. It renders only what the server reports in `capabilities`, so the
// same element shows a full local panel (under @gemsforge/dev-companion) or a reduced hosted one (FIT/staging).
// It never sees credentials: a test-client sign-in hands the app a session token through `gf-dev-session`.
import { palette } from './palette.js';

const STATE_TEXT = { ready: 'Ready', starting: 'Starting', stopping: 'Stopping', stopped: 'Stopped', failed: 'Failed', partial: 'Partly running', offline: 'Offline' };
const COLLAPSE_KEY = 'gf-dev-console:collapsed';
/** localStorage key prefix for the active synthetic test client (GemsForge/ui#141); one entry per route prefix. */
const ACTIVE_CLIENT_KEY = 'gf-dev-console:active-client:';

/** Formats seconds as a short uptime such as `45s`, `12m 03s` or `3h 07m`. */
export function formatUptime(seconds) {
  if (seconds === null || seconds === undefined) return '—';
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${String(seconds % 60).padStart(2, '0')}s`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ${String(minutes % 60).padStart(2, '0')}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

/** Describes a release-branch comparison, for example `2 ahead, 1 behind origin/staging`. */
export function describeDrift({ ref, ahead, behind, known }) {
  if (!known) return `${ref}: not fetched`;
  if (!ahead && !behind) return `Up to date with ${ref}`;
  return [ahead ? `${ahead} ahead` : '', behind ? `${behind} behind` : ''].filter(Boolean).join(', ') + ` ${ref}`;
}

const STALE_FETCH_MS = 24 * 60 * 60 * 1000;

/**
 * How a release-branch comparison should look: `warn` when it can't be compared or the branch is behind
 * (you're missing work from staging or master), `ok` when level, `neutral` when only ahead (normal on a story branch).
 */
export function driftTone({ ahead, behind, known }) {
  if (!known || behind) return 'warn';
  return ahead ? 'neutral' : 'ok';
}

/** Describes the last fetch; never fetched, or more than a day ago, is a warning. */
export function describeFetched(fetchedAt, now = Date.now()) {
  if (!fetchedAt) return { text: 'Never fetched', tone: 'warn' };
  const age = Math.max(0, now - new Date(fetchedAt).getTime());
  const minutes = Math.floor(age / 60000);
  const text = minutes < 1 ? 'Fetched just now' : minutes < 60 ? `Fetched ${minutes}m ago`
    : minutes < 1440 ? `Fetched ${Math.floor(minutes / 60)}h ago` : `Fetched ${Math.floor(minutes / 1440)}d ago`;
  return { text, tone: age > STALE_FETCH_MS ? 'warn' : 'neutral' };
}

const STYLES = `
:host { ${palette} display: block; font-family: var(--gfd-font-sans); font-size: 13px; line-height: 1.35; color: var(--gfd-ink); }
:host([hidden]) { display: none; }
* { box-sizing: border-box; }
aside { background: var(--gfd-bg); border-bottom: 1px solid var(--gfd-line-strong); padding: 2px 12px; }
.head { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; min-height: 32px; }
.toggle { all: unset; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; min-height: 28px; font-weight: 700; letter-spacing: .06em; color: var(--gfd-heading); border-radius: var(--gfd-r-ctl); padding: 0 4px; white-space: nowrap; }
.toggle::before { content: ''; width: 0; height: 0; border: 5px solid transparent; border-left-color: currentColor; transform: rotate(90deg); transform-origin: 25% 50%; transition: transform .15s; }
.toggle[aria-expanded="false"]::before { transform: none; }
.where { color: var(--gfd-muted); white-space: nowrap; }
.pill { display: inline-flex; align-items: center; gap: 6px; padding: 0 8px; min-height: 22px; border-radius: var(--gfd-r-pill); background: var(--gfd-surface-2); border: 1px solid var(--gfd-line-strong); white-space: nowrap; }
.pill::before, .dot { content: ''; display: inline-block; flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--gfd-muted); }
.pill[data-state="ready"] { background: var(--gfd-ok-bg); }
.pill[data-state="ready"]::before, .dot[data-state="ready"] { background: var(--gfd-ok); }
.pill[data-state="failed"], .pill[data-state="offline"] { background: var(--gfd-danger-bg); }
.pill[data-state="failed"]::before, .pill[data-state="offline"]::before, .dot[data-state="failed"] { background: var(--gfd-danger); }
.pill[data-state="starting"], .pill[data-state="stopping"], .pill[data-state="partial"] { background: var(--gfd-warn-bg); }
.pill[data-state="starting"]::before, .pill[data-state="stopping"]::before, .pill[data-state="partial"]::before, .dot[data-state="starting"], .dot[data-state="stopping"], .dot[data-state="held"] { background: var(--gfd-warn); }
.message { flex: 1 1 160px; min-width: 0; margin: 0; color: var(--gfd-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.message.error { color: var(--gfd-danger); }
.branch { font-family: var(--gfd-font-mono); color: var(--gfd-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 40ch; }
.body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2px; padding: 2px 0 6px; max-height: 40vh; overflow-y: auto; border-top: 1px solid var(--gfd-line); }
.body[hidden] { display: none; }
.line { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; min-height: 32px; padding: 2px 0; }
.line[hidden] { display: none; }
.tag { flex: none; width: 64px; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--gfd-muted); }
/* Desktop: services sit side by side on one line. Phones: one shared grid, so the columns line up (below). */
.svc-list { display: contents; list-style: none; margin: 0; padding: 0; }
.svc { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; font-variant-numeric: tabular-nums; }
.svc-name { display: inline-flex; align-items: center; gap: 8px; font-weight: 600; color: var(--gfd-heading); white-space: nowrap; }
.meta { color: var(--gfd-muted); font-family: var(--gfd-font-mono); font-size: 12px; white-space: nowrap; }
.mono { font-family: var(--gfd-font-mono); }
.meta.held { color: var(--gfd-warn); font-weight: 600; }
.actions { display: inline-flex; gap: 4px; }
.actions[hidden] { display: none; }
button.btn { font: inherit; font-size: 12px; color: var(--gfd-ink); background: transparent; border: 1px solid var(--gfd-control-line); border-radius: var(--gfd-r-ctl); min-height: 28px; min-width: 28px; padding: 0 8px; cursor: pointer; white-space: nowrap; }
button.btn:hover:not(:disabled) { background: var(--gfd-surface-2); }
button.btn:disabled { opacity: .45; cursor: not-allowed; }
button.primary { background: var(--gfd-accent); color: var(--gfd-on-accent); border-color: var(--gfd-accent); font-weight: 600; }
button.primary:hover:not(:disabled) { background: var(--gfd-accent-hover); }
button.danger { border-color: var(--gfd-danger); color: var(--gfd-danger); }
:focus-visible { outline: 2px solid var(--gfd-focus); outline-offset: 2px; }
.commit { min-width: 0; max-width: 30ch; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--gfd-muted); }
.drift { display: contents; list-style: none; margin: 0; padding: 0; }
.chip { padding: 0 8px; min-height: 22px; display: inline-flex; align-items: center; gap: 5px; border-radius: var(--gfd-r-pill); background: var(--gfd-surface-2); border: 1px solid var(--gfd-line-strong); white-space: nowrap; }
/* Git items that need attention: amber text on an amber fill, no border, plus a "!" so it isn't colour alone. */
.chip[data-tone="warn"] { background: var(--gfd-warn-bg); border-color: transparent; color: var(--gfd-warn); font-weight: 600; }
.chip[data-tone="warn"]::before { content: "!" / ""; display: inline-grid; place-items: center; width: 14px; height: 14px; border-radius: 50%; background: var(--gfd-warn); color: var(--gfd-warn-bg); font-size: 10px; font-weight: 800; }
.chip[hidden] { display: none; }
.chip[data-tone="ok"] { color: var(--gfd-ok); border-color: var(--gfd-ok-bg); background: var(--gfd-ok-bg); }
select { font: inherit; font-size: 12px; color: var(--gfd-ink); background: var(--gfd-surface-2); border: 1px solid var(--gfd-control-line); border-radius: var(--gfd-r-ctl); min-height: 28px; padding: 0 6px; max-width: 100%; }
select:disabled { opacity: .6; }
.active { color: var(--gfd-heading); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.active[hidden] { display: none; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
dialog { background: var(--gfd-surface); color: var(--gfd-ink); border: 1px solid var(--gfd-warn); border-radius: var(--gfd-r-ctl); padding: 16px; max-width: min(420px, 92vw); font-family: var(--gfd-font-sans); }
dialog::backdrop { background: rgb(0 0 0 / .55); }
dialog h2 { all: unset; display: block; font-weight: 700; font-size: 15px; color: var(--gfd-heading); margin-bottom: 8px; }
dialog p { margin: 0 0 14px; }
dialog .row { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
@media (max-width: 599px) {
  aside { padding: 2px 8px; } .tag { width: auto; } .line.services .tag { width: 100%; }
  .svc-list { display: grid; grid-template-columns: repeat(5, max-content); align-items: center; gap: 4px 10px; font-variant-numeric: tabular-nums; }
  .svc { display: contents; }
  .message { flex-basis: 100%; order: 5; } .branch { max-width: 100%; flex: 1 1 0; }
  /* Collapsed on a phone: one bar. A routine status line stays available to screen readers; errors still show. */
  :host([data-collapsed]) .message:not(.error) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  :host([data-collapsed]) .where { display: none; }
}
@media (prefers-reduced-motion: reduce) { .toggle::before { transition: none; } }
`;

const TEMPLATE = `
<aside aria-label="Developer console" part="console">
  <div class="head">
    <button class="toggle" type="button" aria-expanded="true" aria-controls="gfd-body">Dev console</button>
    <span class="where" data-ref="where">Connecting…</span>
    <span class="pill" data-ref="pill" data-state="starting">Starting</span>
    <p class="message" data-ref="message" role="status" aria-live="polite"></p>
    <span class="chip" data-ref="gitAlert" data-tone="warn" hidden></span>
    <span class="branch" data-ref="branch" hidden></span>
  </div>
  <div class="body" id="gfd-body" data-ref="body">
    <div class="line services" data-ref="services" role="group" aria-labelledby="gfd-services-title" hidden>
      <span class="tag" id="gfd-services-title">Services</span>
      <ul class="svc-list" data-ref="rows"></ul>
    </div>
    <div class="line" data-ref="git" role="group" aria-labelledby="gfd-git-title" hidden>
      <span class="tag" id="gfd-git-title">Git</span>
      <span class="mono" data-ref="gitBranch"></span>
      <span class="commit" data-ref="gitCommit"></span>
      <span class="chip" data-ref="gitDirty"></span>
      <ul class="drift" data-ref="drift" aria-label="Compared with release branches"></ul>
      <span class="chip" data-ref="gitFetched"></span>
      <button class="btn" type="button" data-ref="fetch">Fetch</button>
    </div>
    <div class="line" data-ref="clients" role="group" aria-labelledby="gfd-clients-title" hidden>
      <span class="tag" id="gfd-clients-title">Test data</span>
      <select data-ref="select" aria-label="Synthetic test client"><option value="">Choose a test client</option></select>
      <span class="active" data-ref="active" hidden></span>
    </div>
  </div>
  <dialog data-ref="dialog" aria-labelledby="gfd-dialog-title" aria-describedby="gfd-dialog-text">
    <h2 id="gfd-dialog-title" data-ref="dialogTitle"></h2>
    <p id="gfd-dialog-text" data-ref="dialogText"></p>
    <div class="row">
      <button class="btn" type="button" data-ref="dialogCancel">Cancel</button>
      <button class="btn primary" type="button" data-ref="dialogConfirm"></button>
    </div>
  </dialog>
</aside>`;

/**
 * The `<gf-dev-console>` element.
 *
 * Attributes: `prefix` (route prefix, default `/__gf_dev`), `poll-interval` (ms, default 2000, minimum 1000).
 * Property: `isSignedIn` — a function the app sets; when it returns true, switching test client asks first.
 * Event: `gf-dev-session` (bubbles, composed) with `detail: { token, client: { id, label } }` after a
 * synthetic sign-in. The app stores the token, clears user-scoped caches and loads the user.
 *
 * Active client (#141): after a sign-in the console remembers the client's synthetic id and label (never the
 * token) in `localStorage`, keeps the select on it and shows "Signed in as <label>", across reloads. Once the app
 * has set `isSignedIn`, a check that returns false (the app signed out) clears it.
 */
export class GfDevConsole extends HTMLElement {
  static get observedAttributes() { return ['prefix', 'poll-interval']; }

  constructor() {
    super();
    this.signedInCheck = () => false;
    this.signedInCheckSet = false;
    this.root = this.attachShadow({ mode: 'open' });
    this.root.innerHTML = `<style>${STYLES}</style>${TEMPLATE}`;
    this.refs = Object.fromEntries([...this.root.querySelectorAll('[data-ref]')].map((node) => [node.dataset.ref, node]));
    this.toggle = this.root.querySelector('.toggle');
    this.rowsById = new Map();
    this.busy = false;
    this.clientList = [];
    this.lastStatus = null;
    this.timer = null;
    this.toggle.addEventListener('click', () => this.#setCollapsed(this.toggle.getAttribute('aria-expanded') === 'true'));
    this.refs.fetch.setAttribute('aria-label', 'Fetch release branches');
    this.refs.fetch.addEventListener('click', () => void this.#run({ action: 'fetch' }, 'Fetched the release branches.'));
    this.refs.select.addEventListener('change', () => this.#chooseClient(this.refs.select.value));
    this.refs.dialogCancel.addEventListener('click', () => this.#closeDialog(false));
    this.refs.dialog.addEventListener('cancel', (event) => { event.preventDefault(); this.#closeDialog(false); });
    this.refs.dialogConfirm.addEventListener('click', () => this.#closeDialog(true));
    this.onVisibility = () => { if (!document.hidden) void this.refresh(); };
  }

  /** The app's signed-in check. Setting it also lets the console clear the active client on sign-out. */
  get isSignedIn() { return this.signedInCheck; }
  set isSignedIn(check) {
    this.signedInCheck = typeof check === 'function' ? check : () => false;
    this.signedInCheckSet = typeof check === 'function';
    this.#syncActiveClient();
  }

  get prefix() { return (this.getAttribute('prefix') || '/__gf_dev').replace(/\/$/, ''); }
  get pollInterval() { return Math.max(1000, Number(this.getAttribute('poll-interval')) || 2000); }

  connectedCallback() {
    let collapsed = false;
    try { collapsed = sessionStorage.getItem(COLLAPSE_KEY) === 'true'; } catch { /* storage blocked */ }
    this.#setCollapsed(collapsed, false);
    document.addEventListener('visibilitychange', this.onVisibility);
    void this.refresh().then(() => this.#loadClients());
    this.#schedule();
  }

  disconnectedCallback() {
    clearInterval(this.timer);
    this.timer = null;
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  attributeChangedCallback(name) {
    if (name === 'poll-interval' && this.timer) this.#schedule();
  }

  #schedule() {
    clearInterval(this.timer);
    this.timer = setInterval(() => { if (!document.hidden) void this.refresh(); }, this.pollInterval);
  }

  #setCollapsed(collapsed, remember = true) {
    this.toggle.setAttribute('aria-expanded', String(!collapsed));
    this.refs.body.hidden = collapsed;
    this.toggleAttribute('data-collapsed', collapsed);
    if (remember) { try { sessionStorage.setItem(COLLAPSE_KEY, String(collapsed)); } catch { /* storage blocked */ } }
  }

  async #request(path, body) {
    const response = await fetch(`${this.prefix}${path}`, body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store', credentials: 'same-origin' }
      : { cache: 'no-store', credentials: 'same-origin' });
    let result = {};
    try { result = await response.json(); } catch { /* non-JSON error page */ }
    return { ok: response.ok, status: response.status, result };
  }

  #say(text, error = false, hold = false) {
    if (hold) this.holdUntil = Date.now() + 5000;
    this.refs.message.textContent = text;
    this.refs.message.classList.toggle('error', error);
    this.refs.message.setAttribute('role', error ? 'alert' : 'status');
  }

  /** Fetches `/status` and updates the panel in place, keeping focus and selection. */
  async refresh() {
    let status;
    try {
      const { ok, status: code, result } = await this.#request('/status');
      if (!ok && code !== 503) throw new Error(String(code));
      status = result;
    } catch {
      this.#renderOffline();
      return;
    }
    this.lastStatus = status;
    const capabilities = new Set(Array.isArray(status.capabilities) ? status.capabilities : []);
    const state = status.health?.state ?? 'failed';
    this.refs.where.textContent = [status.app, status.environment].filter(Boolean).join(' · ');
    this.refs.pill.dataset.state = state;
    this.refs.pill.textContent = STATE_TEXT[state] ?? state;
    if (!this.busy && !this.refs.message.classList.contains('error') && !(this.holdUntil > Date.now())) this.#say(status.health?.detail ?? '');
    this.#renderServices(capabilities.has('services') ? status.services ?? [] : null, capabilities.has('processControl'));
    this.#renderGit(capabilities.has('git') ? status.git : null);
    this.refs.clients.hidden = !capabilities.has('testClients');
    if (!this.refs.clients.hidden) this.#syncActiveClient();
    this.#updateClientAvailability();
  }

  #renderOffline() {
    this.refs.where.textContent = 'Dev console';
    this.refs.pill.dataset.state = 'offline';
    this.refs.pill.textContent = STATE_TEXT.offline;
    this.#say('The dev companion is not reachable. Start the app with gf-dev (npm run dev) to reconnect.', true);
  }

  #renderServices(services, controls) {
    this.refs.services.hidden = !services;
    if (!services) return;
    const ids = services.map((s) => s.id).join('|');
    if (ids !== [...this.rowsById.keys()].join('|')) {
      this.refs.rows.replaceChildren();
      this.rowsById.clear();
      for (const service of services) this.rowsById.set(service.id, this.#createRow(service));
    }
    for (const service of services) {
      const row = this.rowsById.get(service.id);
      const stateText = STATE_TEXT[service.state] ?? service.state;
      // A stray process (not started by the console) holds this service's port: name it, offer to end it.
      const holder = service.pid === null && service.portHolder ? service.portHolder : null;
      row.holder = holder;
      row.dot.dataset.state = holder ? 'held' : service.state;
      row.dot.title = holder ? 'Port in use' : stateText;
      const shownPid = service.pid ?? holder?.pid ?? null;
      row.pid.textContent = shownPid ? `pid ${shownPid}` : '—';
      row.port.textContent = service.port ? `:${service.port}` : '—';
      row.uptime.classList.toggle('held', Boolean(holder));
      row.uptime.textContent = holder ? `held by ${holder.name || 'another app'}`
        : service.uptimeSeconds !== null ? `up ${formatUptime(service.uptimeSeconds)}${service.restarts ? ` · ↻${service.restarts}` : ''}` : stateText.toLowerCase();
      row.spoken.textContent = holder
        ? `Stopped. Port ${service.port} is in use by ${holder.name || 'another process'}${holder.pid ? `, PID ${holder.pid}` : ''}, which the console did not start.`
        : `${stateText}. ${[service.pid ? `PID ${service.pid}` : null, service.port ? `port ${service.port}` : null,
          service.uptimeSeconds !== null ? `uptime ${formatUptime(service.uptimeSeconds)}` : null, `${service.restarts ?? 0} restarts`].filter(Boolean).join(', ')}.`;
      row.actions.hidden = !controls;
      // One button starts, stops or ends the stray holder, so the row only offers what makes sense now.
      row.running = service.pid !== null;
      const power = holder ? 'End' : row.running ? 'Stop' : 'Start';
      row.buttons.power.textContent = holder ? 'End process' : power;
      row.buttons.power.setAttribute('aria-label', holder
        ? `End ${holder.name || 'process'}${holder.pid ? ` PID ${holder.pid}` : ''}, which holds port ${service.port}`
        : `${power} ${service.label}`);
      row.buttons.power.className = row.running || holder ? 'btn danger' : 'btn';
      row.buttons.power.disabled = this.busy || service.state === 'stopping' || Boolean(holder && !holder.pid);
      row.buttons.restart.disabled = this.busy || !row.running;
      // Nothing to restart while a stray process holds the port; hiding it keeps the phone row in its columns.
      row.buttons.restart.hidden = Boolean(holder);
    }
  }

  #createRow(service) {
    const li = document.createElement('li');
    li.className = 'svc';
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.setAttribute('aria-hidden', 'true');
    const name = document.createElement('span');
    name.className = 'svc-name';
    name.textContent = service.label;
    if (service.origin) name.title = 'Serves this page';
    // Screen readers get one sentence; the short visible columns are hidden from them.
    const spoken = document.createElement('span');
    spoken.className = 'sr';
    name.append(spoken);
    name.prepend(dot);
    const column = () => { const span = document.createElement('span'); span.className = 'meta'; span.setAttribute('aria-hidden', 'true'); return span; };
    const pid = column();
    const port = column();
    const uptime = column();
    const actions = document.createElement('span');
    actions.className = 'actions';
    const row = { dot, spoken, pid, port, uptime, actions, buttons: {}, running: service.pid !== null, holder: null };
    for (const kind of ['power', 'restart']) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn';
      if (kind === 'restart') { button.textContent = 'Restart'; button.setAttribute('aria-label', `Restart ${service.label}`); }
      button.addEventListener('click', () => {
        if (kind === 'power' && row.holder) void this.#endPortHolder(service, row.holder);
        else void this.#serviceAction(service, kind === 'restart' ? 'restart' : row.running ? 'stop' : 'start');
      });
      row.buttons[kind] = button;
      actions.append(button);
    }
    li.append(name, pid, port, uptime, actions);
    this.refs.rows.append(li);
    return row;
  }

  async #serviceAction(service, action) {
    if (service.origin && action !== 'start') {
      const confirmed = await this.#confirm(
        `${action === 'stop' ? 'Stop' : 'Restart'} ${service.label}?`,
        `${service.label} serves this page. ${action === 'stop' ? 'Stopping it disconnects the console until you start it again from the terminal.' : 'The page reloads its connection after the restart.'}`,
        `${action === 'stop' ? 'Stop' : 'Restart'} ${service.label}`);
      if (!confirmed) return;
    }
    await this.#run({ action, service: service.id }, `${service.label} ${action === 'stop' ? 'stopped' : action === 'start' ? 'started' : 'restarted'}.`);
  }

  async #endPortHolder(service, holder) {
    const who = `${holder.name || 'process'} (PID ${holder.pid})`;
    const confirmed = await this.#confirm(`End ${who}?`,
      `It holds port ${service.port}, which ${service.label} needs, and the console did not start it. Anything unsaved in that process is lost.`,
      `End PID ${holder.pid}`, true);
    if (!confirmed) return;
    await this.#run({ action: 'end-port-holder', service: service.id, pid: holder.pid },
      `Ended ${who}. Port ${service.port} is free; start ${service.label} when you're ready.`, `Ending PID ${holder.pid}…`);
  }

  async #run(body, doneText, pendingText) {
    this.busy = true;
    this.#setButtonsDisabled(true);
    this.#say(pendingText ?? (body.action === 'fetch' ? 'Fetching…' : `${body.action[0].toUpperCase()}${body.action.slice(1)} requested…`));
    try {
      const { ok, result } = await this.#request('/action', body);
      if (!ok) throw new Error(result.error ?? 'The action failed.');
      this.busy = false;
      this.#say(doneText, false, true);
    } catch (error) {
      this.busy = false;
      this.#say(error instanceof Error && error.message !== 'Failed to fetch' ? error.message : 'The action failed. Check the launcher output.', true);
    }
    await this.refresh();
  }

  #setButtonsDisabled(disabled) {
    for (const row of this.rowsById.values()) for (const button of Object.values(row.buttons)) button.disabled = disabled;
    this.refs.fetch.disabled = disabled;
    this.refs.select.disabled = disabled || this.clientList.length === 0;
  }

  #renderGit(git) {
    this.refs.git.hidden = !git;
    this.refs.branch.hidden = !git?.available;
    // A git warning count in the header, so a collapsed console still shows that something needs a look.
    const warnings = git?.available
      ? (git.dirtyFiles ? 1 : 0) + git.compare.filter((entry) => driftTone(entry) === 'warn').length + (describeFetched(git.fetchedAt).tone === 'warn' ? 1 : 0)
      : 0;
    this.refs.gitAlert.hidden = warnings === 0;
    this.refs.gitAlert.textContent = `${warnings} git ${warnings === 1 ? 'warning' : 'warnings'}`;
    if (!git) return;
    this.refs.fetch.disabled = this.busy;
    if (!git.available) {
      this.refs.gitBranch.textContent = 'Not a git repository';
      for (const ref of ['gitCommit', 'gitDirty', 'gitFetched']) this.refs[ref].textContent = '';
      this.refs.drift.replaceChildren();
      return;
    }
    this.refs.branch.textContent = git.branch;
    this.refs.gitBranch.textContent = git.branch;
    this.refs.gitCommit.textContent = git.commit ? `${git.commit.sha} ${git.commit.subject}` : '';
    this.refs.gitCommit.title = git.commit ? `${git.commit.sha} ${git.commit.subject}` : '';
    this.refs.gitDirty.textContent = git.dirtyFiles === 0 ? 'Clean' : `${git.dirtyFiles} uncommitted`;
    this.refs.gitDirty.dataset.tone = git.dirtyFiles === 0 ? 'ok' : 'warn';
    const fetched = describeFetched(git.fetchedAt);
    this.refs.gitFetched.textContent = fetched.text;
    this.refs.gitFetched.dataset.tone = fetched.tone;
    this.refs.drift.replaceChildren(...git.compare.map((entry) => {
      const li = document.createElement('li');
      li.className = 'chip';
      li.textContent = describeDrift(entry);
      li.dataset.tone = driftTone(entry);
      return li;
    }));
  }

  async #loadClients() {
    if (this.refs.clients.hidden) return;
    try {
      const { result } = await this.#request('/test-clients');
      this.clientList = Array.isArray(result.clients) ? result.clients.filter((c) => typeof c?.id === 'string' && typeof c?.label === 'string') : [];
      const placeholder = new Option(this.clientList.length ? 'Choose a test client' : 'No test clients configured', '');
      this.refs.select.replaceChildren(placeholder, ...this.clientList.map((client) => new Option(client.label, client.id)));
      if (result.error) this.#say(result.error, true);
      // A remembered client the server no longer lists is stale.
      const active = this.#readActiveClient();
      if (active && !this.clientList.some((client) => client.id === active.id)) this.#writeActiveClient(null);
    } catch {
      this.#say('Could not load the synthetic test clients.', true);
    }
    this.#syncActiveClient();
    this.#updateClientAvailability();
  }

  get #activeClientKey() { return `${ACTIVE_CLIENT_KEY}${this.prefix}`; }

  /** The remembered active client, `{ id, label }`, or null. Storage that is blocked or malformed reads as none. */
  #readActiveClient() {
    try {
      const value = JSON.parse(localStorage.getItem(this.#activeClientKey) ?? 'null');
      return typeof value?.id === 'string' && typeof value?.label === 'string' ? { id: value.id, label: value.label } : null;
    } catch { return null; }
  }

  /** Remembers (or with null, forgets) the active client: synthetic id and label only, never a token. */
  #writeActiveClient(client) {
    try {
      if (client) localStorage.setItem(this.#activeClientKey, JSON.stringify({ id: client.id, label: client.label }));
      else localStorage.removeItem(this.#activeClientKey);
    } catch { /* storage blocked: the line still shows until the page reloads */ }
    // No signed-in check here: the app signs in only when it handles the event that follows.
    this.#syncActiveClient(client, false);
  }

  /**
   * Shows the active client in the select and the "Signed in as" line. Forgets it when the app reports that it
   * is signed out (only once the app has set `isSignedIn`, so an app that never sets it keeps the line).
   */
  #syncActiveClient(known, checkSignedIn = true) {
    let active = known === undefined ? this.#readActiveClient() : known;
    if (active && checkSignedIn && this.signedInCheckSet) {
      let signedIn = true;
      try { signedIn = Boolean(this.signedInCheck()); } catch { signedIn = true; }
      if (!signedIn) {
        try { localStorage.removeItem(this.#activeClientKey); } catch { /* storage blocked */ }
        active = null;
      }
    }
    const listed = active && this.clientList.some((client) => client.id === active.id);
    if (!this.busy) this.refs.select.value = listed ? active.id : '';
    const text = active ? `Signed in as ${active.label}` : '';
    if (this.refs.active.textContent !== text) this.refs.active.textContent = text;
    this.refs.active.hidden = !active;
  }

  #updateClientAvailability() {
    const ready = this.lastStatus?.health?.state === 'ready' || this.lastStatus?.health?.state === 'partial';
    this.refs.select.disabled = this.busy || this.clientList.length === 0 || !ready;
  }

  async #chooseClient(clientId) {
    const client = this.clientList.find((item) => item.id === clientId);
    if (!client) return;
    let signedIn = false;
    try { signedIn = Boolean(this.signedInCheck()); } catch { signedIn = false; }
    if (signedIn && !(await this.#confirm('Switch test client?', `You will be signed out and signed in as ${client.label}. Unsaved changes on this page will be lost.`, `Switch to ${client.label}`))) {
      this.#syncActiveClient();
      return;
    }
    this.busy = true;
    this.#setButtonsDisabled(true);
    this.#say(`Signing in as ${client.label}…`);
    try {
      const { ok, result } = await this.#request('/test-login', { clientId: client.id });
      if (!ok || typeof result.token !== 'string' || !result.token) throw new Error(result.error ?? 'Synthetic sign-in failed.');
      // Remember first: the app usually reloads the page in its handler.
      this.#writeActiveClient(client);
      this.dispatchEvent(new CustomEvent('gf-dev-session', { bubbles: true, composed: true, detail: { token: result.token, client: { id: client.id, label: client.label } } }));
      this.#say(`Signed in as ${client.label}.`, false, true);
    } catch (error) {
      this.#say(error instanceof Error ? error.message : 'Synthetic sign-in failed.', true);
    } finally {
      this.busy = false;
      this.#setButtonsDisabled(false);
      // The app may still be loading the new session; the next status poll checks `isSignedIn` again.
      this.#syncActiveClient(undefined, false);
      await this.refresh();
    }
  }

  #confirm(title, text, confirmLabel, danger = false) {
    this.refs.dialogTitle.textContent = title;
    this.refs.dialogText.textContent = text;
    this.refs.dialogConfirm.textContent = confirmLabel;
    this.refs.dialogConfirm.className = danger ? 'btn danger' : 'btn primary';
    this.returnFocus = this.root.activeElement;
    const dialog = this.refs.dialog;
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    this.refs.dialogCancel.focus();
    return new Promise((done) => { this.resolveDialog = done; });
  }

  #closeDialog(confirmed) {
    const dialog = this.refs.dialog;
    if (typeof dialog.close === 'function' && dialog.open) dialog.close(); else dialog.removeAttribute('open');
    this.returnFocus?.focus?.();
    this.resolveDialog?.(confirmed);
    this.resolveDialog = null;
  }
}
