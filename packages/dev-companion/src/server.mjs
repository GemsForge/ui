// Loopback control API behind the dev console (GemsForge/ui#80). The app's dev server proxies the route
// prefix here and adds the per-run token; a browser never holds the token, and other sites can't use it.
import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { publicClient } from './config.mjs';

const MAX_BODY = 2048;
const LOOPBACK_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i;
const LOOPBACK_ADDRESS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/** Sends a JSON response that is never cached and never sniffed. */
export function sendJson(response, status, value) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  response.end(JSON.stringify(value));
}

async function readJson(request) {
  if (request.headers['content-type']?.split(';')[0].trim() !== 'application/json') throw Object.assign(new Error('type'), { status: 415 });
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY) throw Object.assign(new Error('size'), { status: 413 });
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function sameToken(given, expected) {
  if (typeof given !== 'string') return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Combines service states into one readiness line for the console header. */
export function overallHealth(services) {
  const states = services.map((s) => s.state);
  const blocked = services.find((s) => (s.state === 'stopped' || s.state === 'failed') && s.portHolder);
  if (blocked) {
    const who = blocked.portHolder.pid ? `${blocked.portHolder.name || 'another process'} (pid ${blocked.portHolder.pid})` : 'another process';
    return { state: 'partial', detail: `Port ${blocked.port} for ${blocked.label} is held by ${who}. End it from the console to start ${blocked.label}.` };
  }
  if (states.includes('failed')) return { state: 'failed', detail: `${services.find((s) => s.state === 'failed').label} stopped unexpectedly. Restart it from the console.` };
  if (states.every((s) => s === 'ready')) return { state: 'ready', detail: 'All services are ready.' };
  if (states.every((s) => s === 'stopped')) return { state: 'stopped', detail: 'All services are stopped.' };
  const waiting = services.filter((s) => s.state === 'starting' || s.state === 'stopping').map((s) => s.label);
  if (waiting.length) return { state: 'starting', detail: `Waiting for ${waiting.join(', ')}.` };
  return { state: 'partial', detail: `Stopped: ${services.filter((s) => s.state === 'stopped').map((s) => s.label).join(', ')}.` };
}

/**
 * Creates the control server. Every request must come from loopback, carry the run token (added by the
 * dev-server proxy), name a loopback page host, and, when it has an Origin, come from the app's own page.
 * State-changing requests must have an Origin. Actions are fixed; a request can name only a configured service.
 *
 * @param {object} options
 * @param {import('./config.d.ts').DevConfig} options.config
 * @param {string} options.token Random per-run secret shared with the dev-server proxy.
 * @param {import('./services.mjs').ServiceManager} options.services
 * @param {import('./git.mjs').GitStatus | null} options.git
 * @param {{ id: string, label: string, email: string, password: string }[]} [options.clients]
 * @param {string | null} [options.clientsError] Shown instead of the client list when the local file is invalid.
 * @param {typeof fetch} [options.fetch] Test seam for the sign-in call.
 */
export function createControlServer({ config, token, services, git, clients = [], clientsError = null, fetch: fetchImpl = fetch }) {
  const startedAt = Date.now();
  const prefix = config.routePrefix;
  const originService = config.services.find((s) => s.origin && s.port);
  const allowedOrigins = new Set(originService
    ? [`http://localhost:${originService.port}`, `http://127.0.0.1:${originService.port}`, `http://[::1]:${originService.port}`]
    : []);
  const capabilities = ['health', 'services', 'processControl'];
  if (git) capabilities.push('git');
  if (config.testClients) capabilities.push('testClients');
  const loginService = config.testClients ? config.services.find((s) => s.id === config.testClients.service) : null;

  const handlers = {
    async 'GET /status'(_request, response) {
      const list = await services.describe();
      sendJson(response, 200, {
        app: config.app,
        environment: config.environment,
        capabilities,
        health: overallHealth(list),
        companion: { pid: process.pid, uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000) },
        services: list,
        git: git ? await git.summary() : null,
      });
    },
    async 'GET /test-clients'(_request, response) {
      if (!config.testClients) return sendJson(response, 404, { clients: [], error: 'Test clients are not configured for this app.' });
      if (clientsError) return sendJson(response, 503, { clients: [], error: clientsError });
      sendJson(response, 200, { clients: clients.map(publicClient) });
    },
    async 'POST /action'(request, response) {
      const body = await readJson(request);
      const keys = body && typeof body === 'object' ? Object.keys(body) : [];
      if (body?.action === 'fetch' && keys.length === 1) {
        if (!git) return sendJson(response, 404, { error: 'Git status is turned off for this app.' });
        try { await git.fetch(); } catch { return sendJson(response, 502, { error: 'git fetch failed. Check your network and the remote branches.' }); }
        return sendJson(response, 200, { ok: true });
      }
      if (body?.action === 'end-port-holder') {
        if (typeof body.service !== 'string' || !services.ids().includes(body.service) || !Number.isInteger(body.pid) || body.pid < 1
          || keys.some((key) => !['action', 'service', 'pid'].includes(key))) {
          return sendJson(response, 400, { error: 'Name a configured service and the PID shown for its port.' });
        }
        const result = await services.endPortHolder(body.service, body.pid);
        return result.ok ? sendJson(response, 200, { ok: true }) : sendJson(response, result.status, { error: result.error });
      }
      if (!['start', 'stop', 'restart'].includes(body?.action) || typeof body.service !== 'string'
        || keys.some((key) => key !== 'action' && key !== 'service') || !services.ids().includes(body.service)) {
        return sendJson(response, 400, { error: 'Choose start, stop or restart for a configured service, or fetch.' });
      }
      await services[body.action](body.service);
      sendJson(response, 200, { ok: true });
    },
    async 'POST /test-login'(request, response) {
      if (!config.testClients || !loginService) return sendJson(response, 404, { error: 'Test clients are not configured for this app.' });
      const body = await readJson(request);
      if (!body || typeof body.clientId !== 'string' || Object.keys(body).some((key) => key !== 'clientId')) {
        return sendJson(response, 400, { error: 'Choose one configured synthetic test client.' });
      }
      const client = clients.find((item) => item.id === body.clientId);
      if (!client) return sendJson(response, 404, { error: 'That synthetic test client is not configured.' });
      try {
        const upstream = await fetchImpl(`http://127.0.0.1:${loginService.port}${config.testClients.loginPath}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: client.email, password: client.password }),
          signal: AbortSignal.timeout(10000),
        });
        if (!upstream.ok) return sendJson(response, 401, { error: 'Synthetic sign-in failed. Check the test account setup and the service output.' });
        const result = await upstream.json();
        const sessionToken = result?.[config.testClients.tokenField];
        if (typeof sessionToken !== 'string' || !sessionToken) return sendJson(response, 502, { error: 'The app returned an unexpected sign-in response.' });
        sendJson(response, 200, { token: sessionToken });
      } catch {
        sendJson(response, 503, { error: `Synthetic sign-in is unavailable until ${loginService.label} is ready.` });
      }
    },
  };

  const server = createServer(async (request, response) => {
    try {
      const origin = request.headers.origin;
      const pageHost = request.headers['x-gf-dev-host'];
      if (!LOOPBACK_ADDRESS.has(request.socket.remoteAddress ?? '')
        || !sameToken(request.headers['x-gf-dev-token'], token)
        || typeof pageHost !== 'string' || !LOOPBACK_HOST.test(pageHost)
        || (origin !== undefined && !allowedOrigins.has(origin))
        || (request.method !== 'GET' && origin === undefined)) {
        return sendJson(response, 403, { error: 'This local developer action is not available from here.' });
      }
      const path = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;
      const handler = path.startsWith(`${prefix}/`) ? handlers[`${request.method} ${path.slice(prefix.length)}`] : undefined;
      if (!handler) return sendJson(response, 404, { error: 'Local developer route not found.' });
      await handler(request, response);
    } catch (error) {
      if (response.headersSent) return;
      const status = error?.status ?? (error instanceof SyntaxError ? 400 : 500);
      sendJson(response, status, { error: status === 500 ? 'The local developer action failed. Check the launcher output.' : 'Send one small JSON request.' });
    }
  });
  server.on('clientError', (_error, socket) => socket.destroy());
  return server;
}
