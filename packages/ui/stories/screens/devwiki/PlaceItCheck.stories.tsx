import type { ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, Card, FieldGroup, FocusLayout } from '../../../src/index.js';
import { Failed, Loading, PARTS, Shell, devwiki, phone, wireframe } from './shared.js';

// devwiki "place it" check (GemsForge/ui#17; dev-wiki-api #51). PlaceItCheck.screen.json.
const meta = { title: 'Screens/devwiki/PlaceItCheck', parameters: { layout: 'fullscreen' }, globals: wireframe } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const rail = (
  <Card title="Routing check" variant="quiet" lead="Question 1 of 2. Every answer comes with why.">
    <Button variant="ghost" href="#deck">Back to the deck</Button>
  </Card>
);
const page = (content: ReactNode, withRail = true) => (
  <Shell current="map">
    <FocusLayout title="Where does it belong?" lead="Place the behaviour in the flow." rail={withRail ? rail : undefined} railLabel="This check">
      {content}
    </FocusLayout>
  </Shell>
);
function Question({ answered = false }: { answered?: boolean }) {
  return (
    <Card title="A request to /orders/42 must reach the code that loads order 42." variant="featured">
      <FieldGroup legend="Which part does this?">
        {PARTS.map((part) => (
          <label key={part} className="gf-check">
            <input type="radio" name="place" value={part} defaultChecked={answered && part === 'Routing'} />
            {part}
          </label>
        ))}
      </FieldGroup>
      {answered ? (
        <div role="status" className="gf-stack">
          <p><strong>Right: Routing.</strong> The route template /orders/{'{id}'} matches the URL and picks the handler. Logic then loads the order.</p>
          <Button>Next question</Button>
        </div>
      ) : (
        <Button>Check answer</Button>
      )}
    </Card>
  );
}

export const LoadingState: Story = { render: () => page(<Loading what="The Routing check" />, false) };
export const EmptyState: Story = {
  render: () => page(<Card title="No checks for Routing yet" variant="featured" lead="Study the deck for now; the check arrives with the next content update."><Button>Back to the deck</Button></Card>, false),
};
export const ErrorState: Story = { render: () => page(<Failed what="this check" />, false) };
export const SuccessState: Story = { render: () => page(<Question answered />) };
export const SuccessStateMobile: Story = { globals: phone, render: () => page(<Question answered />) };

// The approved wireframe in the devwiki theme (#18): only the theme global changes.
export const Production: Story = { ...SuccessState, globals: devwiki };
export const ProductionMobile: Story = { ...SuccessState, globals: { ...devwiki, ...phone } };
