// Child-process manager for the local dev companion (GemsForge/ui#80). It only ever signals processes it
// spawned itself, from commands in the committed config; nothing a browser sends reaches a command line.
import { spawn as nodeSpawn, execFile } from 'node:child_process';
import { connect } from 'node:net';
import { resolve } from 'node:path';

const STOP_GRACE_MS = 5000;

/** Resolves true when something accepts TCP connections on the loopback port. */
export function isListening(port, timeoutMs = 500) {
  return new Promise((done) => {
    const socket = connect({ host: '127.0.0.1', port });
    const finish = (value) => { socket.destroy(); done(value); };
    socket.setTimeout(timeoutMs, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
}

/**
 * Starts, stops and describes the services listed in the dev config.
 * States: `stopped`, `starting` (spawned, not yet healthy), `ready`, `stopping`, `failed` (exited on its own).
 */
export class ServiceManager {
  /**
   * @param {object} options
   * @param {readonly import('./config.d.ts').DevService[]} options.services From the validated config.
   * @param {string} options.root The app's repository root; each service's `cwd` is relative to it.
   * @param {Record<string, string>} [options.env] Extra environment for every child (the companion's GF_DEV_ values).
   * @param {(id: string, line: string) => void} [options.onOutput] Receives each output line of each service.
   * @param {(id: string, event: string) => void} [options.onEvent] Receives state changes for the launcher log.
   * @param {typeof nodeSpawn} [options.spawn] Test seam.
   * @param {typeof fetch} [options.fetch] Test seam for health checks.
   * @param {string} [options.platform] Test seam; defaults to `process.platform`.
   */
  constructor({ services, root, env = {}, onOutput = () => {}, onEvent = () => {}, spawn = nodeSpawn, fetch: fetchImpl = fetch, platform = process.platform }) {
    this.root = root;
    this.env = env;
    this.onOutput = onOutput;
    this.onEvent = onEvent;
    this.spawnImpl = spawn;
    this.fetchImpl = fetchImpl;
    this.platform = platform;
    /** @type {Map<string, { config: import('./config.d.ts').DevService, child: any, state: string, startedAt: number | null, restarts: number, exitCode: number | null, exitSignal: string | null, expectedExit: boolean }>} */
    this.entries = new Map(services.map((config) => [config.id, {
      config, child: null, state: 'stopped', startedAt: null, restarts: 0, exitCode: null, exitSignal: null, expectedExit: false,
    }]));
  }

  /** @returns {string[]} The configured service ids, in config order. */
  ids() { return [...this.entries.keys()]; }

  #entry(id) {
    const entry = this.entries.get(id);
    if (!entry) throw new Error(`Unknown service "${id}".`);
    return entry;
  }

  /** Starts one service if it is not already running. */
  async start(id) {
    const entry = this.#entry(id);
    if (entry.child) return;
    const [program, ...args] = entry.config.command;
    const windows = this.platform === 'win32';
    const child = this.spawnImpl(program, args, {
      cwd: resolve(this.root, entry.config.cwd),
      env: { ...process.env, ...entry.config.env, ...this.env },
      stdio: ['ignore', 'pipe', 'pipe'],
      // POSIX: a new process group, so stop() can end the whole tree (npm -> vite, dotnet run -> app).
      detached: !windows,
      // Windows needs a shell for npm.cmd and similar; the command comes only from the committed config.
      shell: windows,
      windowsHide: true,
    });
    Object.assign(entry, { child, state: 'starting', startedAt: Date.now(), exitCode: null, exitSignal: null, expectedExit: false });
    this.onEvent(id, `started (pid ${child.pid ?? 'unknown'})`);
    for (const stream of [child.stdout, child.stderr]) {
      if (!stream) continue;
      let buffered = '';
      stream.setEncoding?.('utf8');
      stream.on('data', (chunk) => {
        buffered += chunk;
        const lines = buffered.split(/\r?\n/);
        buffered = lines.pop() ?? '';
        for (const line of lines) this.onOutput(id, line);
      });
    }
    child.once('error', () => {
      if (entry.child !== child) return;
      Object.assign(entry, { child: null, state: 'failed', exitCode: null });
      this.onEvent(id, 'could not start; check its command in gemsforge.dev.json');
    });
    child.once('exit', (code, signal) => {
      if (entry.child !== child) return;
      const expected = entry.expectedExit;
      Object.assign(entry, { child: null, state: expected ? 'stopped' : 'failed', exitCode: code, exitSignal: signal });
      this.onEvent(id, expected ? 'stopped' : `exited unexpectedly (${signal ?? `code ${code}`})`);
    });
  }

  /** Stops one service and every process it started, waiting for it to exit. */
  async stop(id) {
    const entry = this.#entry(id);
    const { child } = entry;
    if (!child) { if (entry.state === 'failed') entry.state = 'stopped'; return; }
    entry.expectedExit = true;
    entry.state = 'stopping';
    const exited = new Promise((done) => child.once('exit', done));
    this.#signal(child, 'SIGTERM');
    const timer = setTimeout(() => this.#signal(child, 'SIGKILL'), STOP_GRACE_MS);
    await exited;
    clearTimeout(timer);
  }

  /** Stops then starts one service, counting the restart. */
  async restart(id) {
    const entry = this.#entry(id);
    await this.stop(id);
    entry.restarts += 1;
    await this.start(id);
  }

  async startAll() { for (const id of this.ids()) await this.start(id); }

  /** Stops every running service, in reverse start order. */
  async stopAll() { for (const id of this.ids().reverse()) await this.stop(id); }

  #signal(child, signal) {
    if (child.pid === undefined || child.exitCode !== null) return;
    try {
      if (this.platform === 'win32') {
        execFile('taskkill', ['/pid', String(child.pid), '/T', '/F'], () => {});
      } else {
        // Negative PID: the process group created by `detached: true`. Only groups we spawned.
        process.kill(-child.pid, signal);
      }
    } catch {
      try { child.kill(signal); } catch { /* already gone */ }
    }
  }

  /**
   * Describes every service with live readiness: a health URL when configured, else whether its port listens.
   * @returns {Promise<import('./config.d.ts').ServiceStatus[]>}
   */
  async describe(now = Date.now()) {
    return Promise.all([...this.entries.values()].map(async (entry) => {
      const { config } = entry;
      let state = entry.state;
      const child = entry.child;
      if (child && (state === 'starting' || state === 'ready')) {
        const healthy = await this.#isHealthy(config);
        // The child may have exited or been replaced while the health check ran; never overwrite that newer state.
        if (entry.child === child && (entry.state === 'starting' || entry.state === 'ready')) entry.state = healthy ? 'ready' : 'starting';
        state = entry.state;
      }
      return {
        id: config.id,
        label: config.label,
        state,
        pid: entry.child?.pid ?? null,
        port: config.port,
        origin: config.origin,
        uptimeSeconds: entry.child && entry.startedAt ? Math.max(0, Math.floor((now - entry.startedAt) / 1000)) : null,
        restarts: entry.restarts,
        exitCode: entry.exitCode,
      };
    }));
  }

  async #isHealthy(config) {
    if (config.health && config.port) {
      try {
        const response = await this.fetchImpl(`http://127.0.0.1:${config.port}${config.health}`, { signal: AbortSignal.timeout(1500) });
        return response.ok;
      } catch {
        return false;
      }
    }
    if (config.port) return isListening(config.port);
    return true;
  }
}
