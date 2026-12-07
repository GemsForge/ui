// Every story gets the tokens and component styles, and a theme and mode chosen from the toolbar.
import type { Decorator, Preview } from '@storybook/react-vite';
import '@gemsforge/tokens/tokens.css';
import '@gemsforge/tokens/components.css';
import { MODES, THEMES } from '../stories/themes.js';

const withTheme: Decorator = (Story, context) => {
  const root = document.documentElement;
  root.dataset.theme = String(context.globals.theme ?? 'gemsforge');
  root.dataset.mode = String(context.globals.mode ?? 'light');
  root.lang = 'en';
  return <Story />;
};

const preview: Preview = {
  decorators: [withTheme],
  globalTypes: {
    theme: { description: 'Theme', toolbar: { title: 'Theme', icon: 'paintbrush', items: THEMES, dynamicTitle: true } },
    mode: { description: 'Mode', toolbar: { title: 'Mode', icon: 'mirror', items: [...MODES], dynamicTitle: true } },
  },
  initialGlobals: { theme: 'gemsforge', mode: 'light' },
  parameters: { layout: 'padded', controls: { expanded: true } },
};

export default preview;
