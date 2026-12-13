// Dev-server proxy helper (GemsForge/ui#80). Spread into Vite's `server.proxy`. When the app runs under
// `gf-dev`, the console's route prefix goes to the loopback companion with the run token added on the
// server side; under plain `vite` (no GF_DEV_* values) it returns {} and nothing is proxied.

/**
 * @param {{ env?: Record<string, string | undefined> }} [options] Defaults to `process.env`.
 * @returns {Record<string, object>} A Vite `server.proxy` entry, or an empty object.
 */
export function gemsforgeDevProxy({ env = process.env } = {}) {
  const port = Number(env.GF_DEV_CONTROL_PORT);
  const token = env.GF_DEV_CONTROL_TOKEN;
  const prefix = env.GF_DEV_PREFIX;
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !token || !prefix || !/^\/__[a-z0-9_-]{1,40}$/.test(prefix)) return {};
  return {
    [prefix]: {
      target: `http://127.0.0.1:${port}`,
      changeOrigin: true,
      configure(proxy) {
        proxy.on('proxyReq', (proxyReq, request) => {
          proxyReq.setHeader('x-gf-dev-token', token);
          // The host the page was loaded from, so the companion can refuse DNS-rebinding hosts.
          proxyReq.setHeader('x-gf-dev-host', request.headers.host ?? '');
        });
      },
    },
  };
}
