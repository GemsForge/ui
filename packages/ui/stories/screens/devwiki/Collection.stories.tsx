import type { ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, Card, DashboardLayout, Tag, TagGroup } from '../../../src/index.js';
import { CollectibleCard, Failed, Loading, PARTS, Shell, devwiki, phone, wireframe } from './shared.js';

// devwiki card collection (GemsForge/ui#17; dev-wiki-api #53). The one place a grid is allowed, and even
// here the newest card leads. Collection.screen.json.
const meta = { title: 'Screens/devwiki/Collection', parameters: { layout: 'fullscreen' }, globals: wireframe } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const collected: Record<string, [number, number]> = { Request: [2, 3], 'Entry point': [3, 3], Routing: [1, 4], Logic: [1, 3], Data: [0, 3], Response: [0, 2] };
const groupBy = <TagGroup label="Group by" selectionMode="single" defaultSelectedKeys={['part']} items={[{ id: 'part', label: 'Map part' }, { id: 'layer', label: 'Layer' }]} />;
const page = (content: ReactNode) => (
  <Shell current="collection">
    <DashboardLayout title="Your collection" lead="Cards join after you get them right across reviews. Missing cards show what's left." actions={groupBy}>
      {content}
    </DashboardLayout>
  </Shell>
);
const grid = (
  <>
    <div style={{ gridColumn: '1 / -1' }}>
      <CollectibleCard part="Routing" number={2} rarity="Rare" question="Newest: what decides which code handles a request?" stacks={['ASP.NET Core', 'Express']} />
    </div>
    {PARTS.map((part) => {
      const [have, of] = collected[part] ?? [0, 0];
      return (
        <Card key={part} title={part} variant="quiet" lead={`${have} of ${of} cards`}>
          {have === of ? <Tag tone="ok">Set complete</Tag> : <Tag>{`${of - have} missing`}</Tag>}
        </Card>
      );
    })}
  </>
);

export const LoadingState: Story = { render: () => page(<Loading what="Your collection" />) };
export const EmptyState: Story = {
  render: () => page(<Card title="No cards yet" variant="featured" lead="Rate a card Got it across a few reviews and it joins your collection."><Button>Open the Routing deck</Button></Card>),
};
export const ErrorState: Story = { render: () => page(<Failed what="your collection" />) };
export const SuccessState: Story = { render: () => page(grid) };
export const SuccessStateMobile: Story = { globals: phone, render: () => page(grid) };

// The approved wireframe in the devwiki theme (#18): only the theme global changes.
export const Production: Story = { ...SuccessState, globals: devwiki };
export const ProductionMobile: Story = { ...SuccessState, globals: { ...devwiki, ...phone } };
