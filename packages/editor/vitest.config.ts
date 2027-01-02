// The editor's tests moved with it from the GemsForgeAPI Console, and use the same settings as there.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    setupFiles: "./vitest.setup.ts",
    globals: true,
    include: ["src/**/*.test.{ts,tsx}"],
    maxWorkers: 2,
  },
});
