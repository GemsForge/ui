// The component tests moved with the package from GemsForgeAPI Console (its vite.config.ts test block).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: { 'process.env.TAMAGUI_TARGET': JSON.stringify('web') },
  test: {
    environment: 'jsdom',
    setupFiles: './vitest.setup.ts',
    globals: true,
    include: ['src/**/*.test.{ts,tsx}'],
    maxWorkers: 2,
  },
});
