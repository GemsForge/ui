// Storybook catalog (GemsForge/ui#12). Stories live in ../stories and import the TypeScript source, so the
// catalog updates as components change. Built in CI (npm run build-storybook) and uploaded as an artifact.
import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../stories/**/*.stories.tsx'],
  core: { disableTelemetry: true },
  typescript: { reactDocgen: false },
};

export default config;
