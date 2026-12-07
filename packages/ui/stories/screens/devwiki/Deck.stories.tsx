import type { ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, Card, FieldGroup, FocusLayout } from '../../../src/index.js';
import { CollectibleCard, Failed, Loading, Shell, devwiki, phone, wireframe } from './shared.js';

// devwiki deck view (GemsForge/ui#17; dev-wiki-api #50), with Peek (#48) in the page actions. Deck.screen.json.
const meta = { title: 'Screens/devwiki/Deck', parameters: { layout: 'fullscreen' }, globals: wireframe } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const rail = (
  <>
    <Card title="Card 2 of 4" variant="quiet" lead="Still learning: 1. Got it: 1." />
    <Card title="Terms in this deck" variant="quiet">
      <ul>
        <li>Route template</li>
        <li>Endpoint</li>
        <li>Middleware order</li>
      </ul>
    </Card>
  </>
);
const page = (content: ReactNode, withRail = true) => (
  <Shell current="map">
    <FocusLayout title="Routing" lead="Send each URL to the right code." actions={<Button variant="outline">Peek at Express</Button>} rail={withRail ? rail : undefined} railLabel="This deck">
      {content}
    </FocusLayout>
  </Shell>
);
const card = (
  <CollectibleCard part="Routing" number={2} rarity="Rare" question="What decides which code handles a request?" stacks={['ASP.NET Core', 'Express']}>
    <Button>Show answer</Button>
    <p className="gf-hint">Space flips the card too.</p>
    <FieldGroup legend="How well did you know it?">
      <div className="gf-cluster">
        <Button variant="outline">Still learning</Button>
        <Button variant="outline">Almost</Button>
        <Button variant="outline">Got it</Button>
      </div>
    </FieldGroup>
  </CollectibleCard>
);

export const LoadingState: Story = { render: () => page(<Loading what="The Routing deck" />, false) };
export const EmptyState: Story = {
  render: () => page(<Card title="No cards in this deck yet" variant="featured" lead="Routing's cards are on their way. Its check is ready now."><Button>Take the Routing check</Button></Card>, false),
};
export const ErrorState: Story = { render: () => page(<Failed what="this deck" />, false) };
export const SuccessState: Story = { render: () => page(card) };
export const SuccessStateMobile: Story = { globals: phone, render: () => page(card) };

// The approved wireframe in the devwiki theme (#18): only the theme global changes.
export const Production: Story = { ...SuccessState, globals: devwiki };
export const ProductionMobile: Story = { ...SuccessState, globals: { ...devwiki, ...phone } };
