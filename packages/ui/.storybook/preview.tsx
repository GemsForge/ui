// Every story gets the tokens and component styles, and a theme and mode chosen from the toolbar.
// The default mode, auto, leaves data-mode off so the tokens follow the browser's prefers-color-scheme: a
// dark screenshot (verify-ui's capture.mjs) then renders dark (GemsForge/ui#162).
import type { Decorator, Preview } from '@storybook/react-vite';
import '@gemsforge/tokens/tokens.css';
import '@gemsforge/tokens/components.css';
import { MODES, THEMES } from '../stories/themes.js';

const withTheme: Decorator = (Story, context) => {
  const root = document.documentElement;
  root.dataset.theme = String(context.globals.theme ?? 'gemsforge');
  const mode = String(context.globals.mode ?? 'auto');
  if (mode === 'auto') delete root.dataset.mode;
  else root.dataset.mode = mode;
  const size = String(context.globals.size ?? 'default');
  if (size === 'default') delete root.dataset.size;
  else root.dataset.size = size;
  root.lang = 'en';
  return <Story />;
};

const preview: Preview = {
  decorators: [withTheme],
  globalTypes: {
    theme: { description: 'Theme', toolbar: { title: 'Theme', icon: 'paintbrush', items: THEMES, dynamicTitle: true } },
    mode: { description: 'Mode', toolbar: { title: 'Mode', icon: 'mirror', items: [{ value: 'auto', title: 'Match browser' }, ...MODES], dynamicTitle: true } },
    size: { description: 'Size', toolbar: { title: 'Size', icon: 'grow', items: [{ value: 'default', title: 'Default size' }, { value: 'large', title: 'Large size' }], dynamicTitle: true } },
  },
  initialGlobals: { theme: 'gemsforge', mode: 'auto', size: 'default' },
  parameters: { layout: 'padded', controls: { expanded: true } },
};

export default preview;
