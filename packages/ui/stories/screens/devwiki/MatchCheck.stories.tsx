import type { ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, Card, FieldGroup, FocusLayout } from '../../../src/index.js';
import { Failed, Loading, Shell, devwiki, phone, wireframe } from './shared.js';

// devwiki "match" check (GemsForge/ui#17; dev-wiki-api #51): files from several stacks to the job they do.
// MatchCheck.screen.json.
const meta = { title: 'Screens/devwiki/MatchCheck', parameters: { layout: 'fullscreen' }, globals: wireframe } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const files = [
  { file: 'Program.cs', stack: 'ASP.NET Core', job: 'Entry point' },
  { file: 'routes/orders.js', stack: 'Express', job: 'Routing' },
  { file: 'orders/services.py', stack: 'Django', job: 'Logic' },
];
const jobs = ['Entry point', 'Routing', 'Logic'];
const rail = (
  <Card title="Routing check" variant="quiet" lead="Question 2 of 2. Same job, different stacks.">
    <Button variant="ghost" href="#deck">Back to the deck</Button>
  </Card>
);
const page = (content: ReactNode, withRail = true) => (
  <Shell current="map">
    <FocusLayout title="Match each file to its job" lead="The names change between stacks; the jobs don't." rail={withRail ? rail : undefined} railLabel="This check">
      {content}
    </FocusLayout>
  </Shell>
);
function Exercise({ answered = false }: { answered?: boolean }) {
  return (
    <Card title="Three files, three jobs" variant="featured">
      {files.map((f) => (
        <FieldGroup key={f.file} legend={<><code>{f.file}</code> ({f.stack})</>}>
          <div className="gf-cluster">
            {jobs.map((job) => (
              <label key={job} className="gf-check">
                <input type="radio" name={f.file} value={job} defaultChecked={answered && job === f.job} />
                {job}
              </label>
            ))}
          </div>
        </FieldGroup>
      ))}
      {answered ? (
        <p role="status"><strong>All three right.</strong> Each file starts, routes or does the work, whatever the stack calls it.</p>
      ) : (
        <Button>Check answers</Button>
      )}
    </Card>
  );
}

export const LoadingState: Story = { render: () => page(<Loading what="The Routing check" />, false) };
export const EmptyState: Story = {
  render: () => page(<Card title="No match exercise for Routing yet" variant="featured" lead="The place-it question is ready."><Button>Take the place-it question</Button></Card>, false),
};
export const ErrorState: Story = { render: () => page(<Failed what="this check" />, false) };
export const SuccessState: Story = { render: () => page(<Exercise answered />) };
export const SuccessStateMobile: Story = { globals: phone, render: () => page(<Exercise answered />) };

// The approved wireframe in the devwiki theme (#18): only the theme global changes.
export const Production: Story = { ...SuccessState, globals: devwiki };
export const ProductionMobile: Story = { ...SuccessState, globals: { ...devwiki, ...phone } };
