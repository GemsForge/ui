// Example app: the console's route prefix is proxied to the companion only when run under gf-dev.
import { defineConfig } from 'vite';
import { gemsforgeDevProxy } from '../src/vite.mjs';

export default defineConfig({
  server: { host: '127.0.0.1', proxy: { ...gemsforgeDevProxy() } },
});
