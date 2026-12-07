import type { ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, Card, FieldGroup, SettingsLayout, TagGroup } from '../../../src/index.js';
import { Failed, Loading, Shell, devwiki, phone, wireframe } from './shared.js';

// devwiki settings with Peek (GemsForge/ui#17; dev-wiki-api #48): the workspace stack changes only here,
// and "Only show my stack" hides Peek. Settings.screen.json.
const meta = { title: 'Screens/devwiki/Settings', parameters: { layout: 'fullscreen' }, globals: wireframe } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const sections = [
  { href: '#stack', label: 'Workspace stack', current: true },
  { href: '#study', label: 'Study' },
  { href: '#account', label: 'Account' },
];
const page = (content: ReactNode) => (
  <Shell current="settings">
    <SettingsLayout title="Settings" sections={sections}>{content}</SettingsLayout>
  </Shell>
);
const settings = (
  <div className="gf-stack">
    <Card title="Workspace stack" lead="Your map and cards use this stack. Peek shows another stack without changing it.">
      <TagGroup label="Your stack" items={[{ id: 'aspnet', label: 'ASP.NET Core' }, { id: 'dapper', label: 'Dapper' }, { id: 'sqlite', label: 'SQLite' }]} />
      <Button variant="outline">Change stack</Button>
    </Card>
    <Card title="Study">
      <FieldGroup legend="Other stacks" hint="Parts devwiki filled in for you still show.">
        <label className="gf-check">
          <input type="checkbox" name="onlyMine" />
          Only show my stack (hides Peek and other-stack examples)
        </label>
      </FieldGroup>
    </Card>
  </div>
);

export const LoadingState: Story = { render: () => page(<Loading what="Your settings" />) };
export const EmptyState: Story = {
  render: () => page(<Card title="Workspace stack" lead="No stack yet. Pick one and your map is labelled in it."><Button>Choose your stack</Button></Card>),
};
export const ErrorState: Story = { render: () => page(<Failed what="your settings" />) };
export const SuccessState: Story = { render: () => page(settings) };
export const SuccessStateMobile: Story = { globals: phone, render: () => page(settings) };

// The approved wireframe in the devwiki theme (#18): only the theme global changes.
export const Production: Story = { ...SuccessState, globals: devwiki };
export const ProductionMobile: Story = { ...SuccessState, globals: { ...devwiki, ...phone } };
