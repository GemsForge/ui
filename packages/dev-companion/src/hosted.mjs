// Hosted handler for FIT/staging sites on Cloudflare Pages Functions or Workers (GemsForge/ui#80).
// It can only report health and sign in a synthetic test client. It imports no `node:` modules and has
// no process, git or file code, so a hosted build cannot contain process controls.
import { DevConfigError, validateDevConfig, validateTestClients, publicClient } from './config.mjs';

const MAX_BODY = 2048;

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

const notFound = () => json(404, { error: 'Not found.' });

/**
 * True only when the hosted environment is on the allow list, the toolbar flag is "true", and the
 * environment is not production. Anything else makes every route a 404.
 */
export function isHostedConsoleEnabled(config, env) {
  const name = env?.[config.hosted.envVar];
  return typeof name === 'string' && !/^prod/i.test(name) && config.hosted.allow.includes(name)
    && env?.[config.hosted.flagVar] === 'true';
}

/**
 * Creates the three hosted routes. The app supplies `callApi`, which reaches its own API (for example
 * through Cloudflare Access and a Tunnel) and adds any service credentials on the server side.
 *
 * @param {object} options
 * @param {unknown} options.config The app's parsed gemsforge.dev.json (validated here).
 * @param {(env: Record<string, unknown>, path: string, init: RequestInit) => Promise<Response>} options.callApi
 * @returns {{ status: Handler, testClients: Handler, testLogin: Handler }}
 * @typedef {(context: { request: Request, env: Record<string, unknown> }) => Promise<Response>} Handler
 */
export function createHostedConsole({ config: rawConfig, callApi }) {
  const config = validateDevConfig(rawConfig);
  const capabilities = config.testClients ? ['health', 'testClients'] : ['health'];

  const readClients = (env) => {
    if (!config.testClients) return null;
    const secret = env?.[config.testClients.hostedSecret];
    if (typeof secret !== 'string' || !secret) return null;
    try { return validateTestClients(JSON.parse(secret), config.testClients); } catch { return null; }
  };

  return {
    async status({ env }) {
      if (!isHostedConsoleEnabled(config, env)) return notFound();
      const environment = String(env[config.hosted.envVar]);
      let health;
      try {
        const response = await callApi(env, config.hosted.healthPath, { method: 'GET' });
        health = response.ok
          ? { state: 'ready', detail: `${environment} API is ready.` }
          : { state: 'failed', detail: `${environment} API health check failed.` };
      } catch {
        health = { state: 'failed', detail: `${environment} API is unavailable.` };
      }
      return json(200, { app: config.app, environment, capabilities, health, services: null, git: null });
    },

    async testClients({ env }) {
      if (!isHostedConsoleEnabled(config, env) || !config.testClients) return notFound();
      const clients = readClients(env);
      if (!clients) return json(503, { clients: [], error: 'Synthetic test clients are not configured for this environment.' });
      return json(200, { clients: clients.map(publicClient) });
    },

    async testLogin({ request, env }) {
      if (!isHostedConsoleEnabled(config, env) || !config.testClients) return notFound();
      const origin = request.headers.get('origin');
      if (!origin || origin !== new URL(request.url).origin) return json(403, { error: 'This developer action is not available from this origin.' });
      const clients = readClients(env);
      if (!clients) return json(503, { error: 'Synthetic test clients are not configured for this environment.' });
      if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json'
        || Number(request.headers.get('content-length') ?? 0) > MAX_BODY) {
        return json(400, { error: 'Choose one configured synthetic test client.' });
      }
      try {
        const text = await request.text();
        if (new TextEncoder().encode(text).length > MAX_BODY) return json(400, { error: 'Choose one configured synthetic test client.' });
        const body = JSON.parse(text);
        if (!body || typeof body !== 'object' || typeof body.clientId !== 'string' || Object.keys(body).some((key) => key !== 'clientId')) {
          return json(400, { error: 'Choose one configured synthetic test client.' });
        }
        const client = clients.find((item) => item.id === body.clientId);
        if (!client) return json(404, { error: 'That synthetic test client is not configured.' });
        const upstream = await callApi(env, config.testClients.loginPath, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: client.email, password: client.password }),
        });
        if (!upstream.ok) return json(401, { error: 'Synthetic sign-in failed. Check the test account setup.' });
        const result = await upstream.json();
        const token = result?.[config.testClients.tokenField];
        if (typeof token !== 'string' || !token) return json(502, { error: 'The API returned an unexpected sign-in response.' });
        return json(200, { token });
      } catch {
        return json(503, { error: 'Synthetic sign-in is unavailable.' });
      }
    },
  };
}

export { DevConfigError };
