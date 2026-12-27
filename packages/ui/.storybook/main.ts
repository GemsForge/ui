// Storybook catalog (GemsForge/ui#12). Stories live in ../stories and import the TypeScript source, so the
// catalog updates as components change. Built in CI (npm run build-storybook) and uploaded as an artifact.
import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  // The messenger's screens (#207) live in their own package and show here with everything else.
  stories: ['../stories/**/*.stories.tsx', '../../messenger/stories/**/*.stories.tsx'],
  core: { disableTelemetry: true },
  typescript: { reactDocgen: false },
};

export default config;
