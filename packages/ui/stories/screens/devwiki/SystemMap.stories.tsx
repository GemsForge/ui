import type { ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, Card, FocusLayout } from '../../../src/index.js';
import { Failed, Loading, Schematic, Shell, devwiki, phone, wireframe } from './shared.js';

// devwiki "Here's your system" (GemsForge/ui#17; dev-wiki-api #49). SystemMap.screen.json.
const meta = { title: 'Screens/devwiki/SystemMap', parameters: { layout: 'fullscreen' }, globals: wireframe } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const rail = (
  <>
    <Card title="You are here" variant="quiet" lead="Next deck: Routing, part 3 of 6.">
      <Button>Open the Routing deck</Button>
    </Card>
    <Card title="Collection" variant="quiet" lead="7 of 18 cards collected. Entry point is complete." />
  </>
);
const page = (content: ReactNode, withRail = true) => (
  <Shell current="map">
    <FocusLayout title="Here's your system" lead="Every API has these parts. Pick one to study its deck." rail={withRail ? rail : undefined} railLabel="Next steps">
      {content}
    </FocusLayout>
  </Shell>
);

export const LoadingState: Story = { render: () => page(<Loading what="Your system" />, false) };
export const EmptyState: Story = {
  render: () => page(<Card title="Pick your stack first" variant="featured" lead="Your map is labelled in your stack, so start there."><Button>Choose your stack</Button></Card>, false),
};
export const ErrorState: Story = { render: () => page(<Failed what="your system" />, false) };
export const SuccessState: Story = { render: () => page(<Schematic lit={2} />) };
export const SuccessStateMobile: Story = { globals: phone, render: () => page(<Schematic lit={2} />) };

// The approved wireframe in the devwiki theme (#18): only the theme global changes.
export const Production: Story = { ...SuccessState, globals: devwiki };
export const ProductionMobile: Story = { ...SuccessState, globals: { ...devwiki, ...phone } };
