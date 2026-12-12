// <gf-dev-console>: the shared GemsForge dev console (GemsForge/ui#80). Framework-free, rendered in Shadow
// DOM so app styles can't leak in or out. It renders only what the server reports in `capabilities`, so the
// same element shows a full local panel (under @gemsforge/dev-companion) or a reduced hosted one (FIT/staging).
// It never sees credentials: a test-client sign-in hands the app a session token through `gf-dev-session`.
import { palette } from './palette.js';

const STATE_TEXT = { ready: 'Ready', starting: 'Starting', stopping: 'Stopping', stopped: 'Stopped', failed: 'Failed', partial: 'Partly running', offline: 'Offline' };
const COLLAPSE_KEY = 'gf-dev-console:collapsed';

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

const STYLES = `
:host { ${palette} display: block; font-family: var(--gfd-font-sans); font-size: 13px; line-height: 1.4; color: var(--gfd-ink); }
:host([hidden]) { display: none; }
* { box-sizing: border-box; }
aside { background: var(--gfd-bg); border-bottom: 1px solid var(--gfd-line-strong); padding: 6px 16px; }
.head { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; min-height: 32px; }
.toggle { all: unset; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; min-height: 32px; font-weight: 700; letter-spacing: .08em; color: var(--gfd-heading); border-radius: var(--gfd-r-ctl); padding: 0 4px; }
.toggle::before { content: ''; width: 0; height: 0; border: 5px solid transparent; border-left-color: currentColor; transform: rotate(90deg); transform-origin: 25% 50%; transition: transform .15s; }
.toggle[aria-expanded="false"]::before { transform: none; }
.where { color: var(--gfd-muted); }
.pill { display: inline-flex; align-items: center; gap: 6px; padding: 2px 10px; border-radius: var(--gfd-r-pill); background: var(--gfd-surface-2); border: 1px solid var(--gfd-line-strong); }
.pill::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--gfd-muted); }
.pill[data-state="ready"] { background: var(--gfd-ok-bg); } .pill[data-state="ready"]::before { background: var(--gfd-ok); }
.pill[data-state="failed"], .pill[data-state="offline"] { background: var(--gfd-danger-bg); } .pill[data-state="failed"]::before, .pill[data-state="offline"]::before { background: var(--gfd-danger); }
.pill[data-state="starting"], .pill[data-state="stopping"], .pill[data-state="partial"] { background: var(--gfd-warn-bg); } .pill[data-state="starting"]::before, .pill[data-state="stopping"]::before, .pill[data-state="partial"]::before { background: var(--gfd-warn); }
.head .branch { margin-left: auto; font-family: var(--gfd-font-mono); color: var(--gfd-muted); overflow-wrap: anywhere; }
.body { display: grid; gap: 10px; padding: 8px 0 6px; }
.body[hidden] { display: none; }
section { background: var(--gfd-surface); border: 1px solid var(--gfd-line); border-radius: var(--gfd-r-ctl); padding: 8px 10px; min-width: 0; }
h2 { all: unset; display: block; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--gfd-muted); margin-bottom: 6px; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 10px; }
@media (min-width: 1100px) { .grid:has([data-ref="services"]:not([hidden])) { grid-template-columns: minmax(0, 1.8fr) minmax(0, 1.2fr) minmax(0, .9fr); } }
.services { container-type: inline-size; }
.table-wrap { overflow-x: auto; }
table { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums; }
th, td { text-align: left; padding: 4px 8px 4px 0; white-space: nowrap; }
th { font-weight: 600; color: var(--gfd-muted); font-size: 12px; }
td.mono, .mono { font-family: var(--gfd-font-mono); }
/* Narrow services panel (phones, or a narrow column): each service becomes a small card, and every control stays visible. */
@container (max-width: 560px) {
  thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  tbody tr { display: flex; flex-wrap: wrap; gap: 2px 14px; padding: 6px 0; border-top: 1px solid var(--gfd-line); }
  tbody tr:first-child { border-top: 0; }
  tbody th { width: 100%; padding: 0; }
  tbody td { padding: 0; }
  tbody td[data-label]::before { content: attr(data-label) ' '; color: var(--gfd-muted); font-family: var(--gfd-font-sans); }
  tbody td.actions-cell { width: 100%; padding-top: 4px; }
}
.actions { display: flex; gap: 4px; }
button.btn { font: inherit; color: var(--gfd-ink); background: transparent; border: 1px solid var(--gfd-control-line); border-radius: var(--gfd-r-ctl); min-height: 32px; min-width: 32px; padding: 0 10px; cursor: pointer; }
button.btn:hover:not(:disabled) { background: var(--gfd-surface-2); }
button.btn:disabled { opacity: .45; cursor: not-allowed; }
button.primary { background: var(--gfd-accent); color: var(--gfd-on-accent); border-color: var(--gfd-accent); font-weight: 600; }
button.primary:hover:not(:disabled) { background: var(--gfd-accent-hover); }
button.danger { border-color: var(--gfd-danger); color: var(--gfd-danger); }
:focus-visible { outline: 2px solid var(--gfd-focus); outline-offset: 2px; }
.git dl { display: grid; grid-template-columns: max-content 1fr; gap: 2px 10px; margin: 0 0 8px; }
.git dt { color: var(--gfd-muted); } .git dd { margin: 0; overflow-wrap: anywhere; }
.drift { list-style: none; margin: 0 0 8px; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
.drift li { padding: 2px 8px; border-radius: var(--gfd-r-pill); background: var(--gfd-surface-2); border: 1px solid var(--gfd-line-strong); }
.drift li[data-behind="true"] { border-color: var(--gfd-warn); }
label { display: grid; gap: 4px; color: var(--gfd-muted); }
select { font: inherit; color: var(--gfd-ink); background: var(--gfd-surface-2); border: 1px solid var(--gfd-control-line); border-radius: var(--gfd-r-ctl); min-height: 32px; padding: 0 8px; max-width: 100%; }
select:disabled { opacity: .6; }
.message { margin: 0; color: var(--gfd-muted); min-height: 1.4em; }
.message.error { color: var(--gfd-danger); }
dialog { background: var(--gfd-surface); color: var(--gfd-ink); border: 1px solid var(--gfd-warn); border-radius: var(--gfd-r-ctl); padding: 16px; max-width: min(420px, 92vw); font-family: var(--gfd-font-sans); }
dialog::backdrop { background: rgb(0 0 0 / .55); }
dialog h2 { all: unset; display: block; font-weight: 700; font-size: 15px; color: var(--gfd-heading); margin-bottom: 8px; }
dialog p { margin: 0 0 14px; }
dialog .row { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
@media (max-width: 599px) { aside { padding: 6px 10px; } .head .branch { margin-left: 0; width: 100%; } }
@media (prefers-reduced-motion: reduce) { .toggle::before { transition: none; } }
`;

const TEMPLATE = `
<aside aria-label="Developer console" part="console">
  <div class="head">
    <button class="toggle" type="button" aria-expanded="true" aria-controls="gfd-body">Dev console</button>
    <span class="where" data-ref="where">Connecting…</span>
    <span class="pill" data-ref="pill" data-state="starting">Starting</span>
    <span class="branch" data-ref="branch" hidden></span>
  </div>
  <div class="body" id="gfd-body" data-ref="body">
    <div class="grid">
      <section class="services" data-ref="services" aria-labelledby="gfd-services-title" hidden>
        <h2 id="gfd-services-title">Services</h2>
        <div class="table-wrap"><table>
          <thead><tr><th scope="col">Service</th><th scope="col">State</th><th scope="col">PID</th><th scope="col">Port</th><th scope="col">Uptime</th><th scope="col">Restarts</th><th scope="col"><span class="sr">Actions</span></th></tr></thead>
          <tbody data-ref="rows"></tbody>
        </table></div>
      </section>
      <section class="git" data-ref="git" aria-labelledby="gfd-git-title" hidden>
        <h2 id="gfd-git-title">Git</h2>
        <dl>
          <dt>Branch</dt><dd class="mono" data-ref="gitBranch"></dd>
          <dt>Last commit</dt><dd data-ref="gitCommit"></dd>
          <dt>Uncommitted</dt><dd data-ref="gitDirty"></dd>
          <dt>Fetched</dt><dd data-ref="gitFetched"></dd>
        </dl>
        <ul class="drift" data-ref="drift" aria-label="Compared with release branches"></ul>
        <button class="btn" type="button" data-ref="fetch">Fetch staging and master</button>
      </section>
      <section data-ref="clients" aria-labelledby="gfd-clients-title" hidden>
        <h2 id="gfd-clients-title">Test data</h2>
        <label>Synthetic test client
          <select data-ref="select"><option value="">Choose a test client</option></select>
        </label>
      </section>
    </div>
  </div>
  <p class="message" data-ref="message" role="status" aria-live="polite"></p>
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
 */
export class GfDevConsole extends HTMLElement {
  static get observedAttributes() { return ['prefix', 'poll-interval']; }

  constructor() {
    super();
    /** @type {() => boolean} */
    this.isSignedIn = () => false;
    this.root = this.attachShadow({ mode: 'open' });
    this.root.innerHTML = `<style>${STYLES} .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }</style>${TEMPLATE}`;
    this.refs = Object.fromEntries([...this.root.querySelectorAll('[data-ref]')].map((node) => [node.dataset.ref, node]));
    this.toggle = this.root.querySelector('.toggle');
    this.rowsById = new Map();
    this.busy = false;
    this.clientList = [];
    this.lastStatus = null;
    this.timer = null;
    this.toggle.addEventListener('click', () => this.#setCollapsed(this.toggle.getAttribute('aria-expanded') === 'true'));
    this.refs.fetch.addEventListener('click', () => void this.#run({ action: 'fetch' }, 'Fetched staging and master.'));
    this.refs.select.addEventListener('change', () => this.#chooseClient(this.refs.select.value));
    this.refs.dialogCancel.addEventListener('click', () => this.#closeDialog(false));
    this.refs.dialog.addEventListener('cancel', (event) => { event.preventDefault(); this.#closeDialog(false); });
    this.refs.dialogConfirm.addEventListener('click', () => this.#closeDialog(true));
    this.onVisibility = () => { if (!document.hidden) void this.refresh(); };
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
      row.cells.state.textContent = STATE_TEXT[service.state] ?? service.state;
      row.cells.pid.textContent = service.pid ?? '—';
      row.cells.port.textContent = service.port ?? '—';
      row.cells.uptime.textContent = formatUptime(service.uptimeSeconds);
      row.cells.restarts.textContent = String(service.restarts ?? 0);
      row.actions.hidden = !controls;
      const running = service.pid !== null;
      row.buttons.start.disabled = this.busy || running;
      row.buttons.stop.disabled = this.busy || !running;
      row.buttons.restart.disabled = this.busy;
    }
  }

  #createRow(service) {
    const tr = document.createElement('tr');
    const cell = (label, mono = false) => {
      const td = document.createElement('td');
      if (label) td.dataset.label = label;
      if (mono) td.className = 'mono';
      tr.append(td);
      return td;
    };
    const name = document.createElement('th');
    name.scope = 'row';
    name.textContent = service.label + (service.origin ? ' (this page)' : '');
    tr.append(name);
    const cells = { state: cell(''), pid: cell('PID', true), port: cell('Port', true), uptime: cell('Up'), restarts: cell('Restarts') };
    const actionsCell = cell('');
    actionsCell.className = 'actions-cell';
    const actions = document.createElement('div');
    actions.className = 'actions';
    const buttons = {};
    for (const [action, text] of [['start', 'Start'], ['stop', 'Stop'], ['restart', 'Restart']]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = action === 'stop' ? 'btn danger' : 'btn';
      button.textContent = text;
      button.setAttribute('aria-label', `${text} ${service.label}`);
      button.addEventListener('click', () => void this.#serviceAction(service, action));
      buttons[action] = button;
      actions.append(button);
    }
    actionsCell.append(actions);
    this.refs.rows.append(tr);
    return { cells, actions, buttons };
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

  async #run(body, doneText) {
    this.busy = true;
    this.#setButtonsDisabled(true);
    this.#say(body.action === 'fetch' ? 'Fetching…' : `${body.action[0].toUpperCase()}${body.action.slice(1)} requested…`);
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
    if (!git) return;
    this.refs.fetch.disabled = this.busy;
    if (!git.available) {
      this.refs.gitBranch.textContent = 'Not a git repository';
      for (const ref of ['gitCommit', 'gitDirty', 'gitFetched']) this.refs[ref].textContent = '—';
      this.refs.drift.replaceChildren();
      return;
    }
    this.refs.branch.textContent = git.branch;
    this.refs.gitBranch.textContent = git.branch;
    this.refs.gitCommit.textContent = git.commit ? `${git.commit.sha} ${git.commit.subject}` : '—';
    this.refs.gitDirty.textContent = git.dirtyFiles === 0 ? 'Clean' : `${git.dirtyFiles} file${git.dirtyFiles === 1 ? '' : 's'}`;
    this.refs.gitFetched.textContent = git.fetchedAt ? new Date(git.fetchedAt).toLocaleString() : 'Never';
    this.refs.drift.replaceChildren(...git.compare.map((entry) => {
      const li = document.createElement('li');
      li.textContent = describeDrift(entry);
      li.dataset.behind = String(Boolean(entry.behind));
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
    } catch {
      this.#say('Could not load the synthetic test clients.', true);
    }
    this.#updateClientAvailability();
  }

  #updateClientAvailability() {
    const ready = this.lastStatus?.health?.state === 'ready' || this.lastStatus?.health?.state === 'partial';
    this.refs.select.disabled = this.busy || this.clientList.length === 0 || !ready;
  }

  async #chooseClient(clientId) {
    const client = this.clientList.find((item) => item.id === clientId);
    if (!client) return;
    let signedIn = false;
    try { signedIn = Boolean(this.isSignedIn()); } catch { signedIn = false; }
    if (signedIn && !(await this.#confirm('Switch test client?', `You will be signed out and signed in as ${client.label}. Unsaved changes on this page will be lost.`, `Switch to ${client.label}`))) {
      this.refs.select.value = '';
      return;
    }
    this.busy = true;
    this.#setButtonsDisabled(true);
    this.#say(`Signing in as ${client.label}…`);
    try {
      const { ok, result } = await this.#request('/test-login', { clientId: client.id });
      if (!ok || typeof result.token !== 'string' || !result.token) throw new Error(result.error ?? 'Synthetic sign-in failed.');
      this.dispatchEvent(new CustomEvent('gf-dev-session', { bubbles: true, composed: true, detail: { token: result.token, client: { id: client.id, label: client.label } } }));
      this.#say(`Signed in as ${client.label}.`, false, true);
    } catch (error) {
      this.#say(error instanceof Error ? error.message : 'Synthetic sign-in failed.', true);
    } finally {
      this.busy = false;
      this.refs.select.value = '';
      this.#setButtonsDisabled(false);
      await this.refresh();
    }
  }

  #confirm(title, text, confirmLabel) {
    this.refs.dialogTitle.textContent = title;
    this.refs.dialogText.textContent = text;
    this.refs.dialogConfirm.textContent = confirmLabel;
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
