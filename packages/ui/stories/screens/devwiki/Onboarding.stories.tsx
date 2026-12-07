import type { ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, Card, FirstRunLayout, Tag, TagGroup, TextField } from '../../../src/index.js';
import { Failed, Loading, brand, devwiki, phone, wireframe } from './shared.js';

// devwiki onboarding, the stack completion step (GemsForge/ui#17; dev-wiki-api #47). Onboarding.screen.json.
const meta = { title: 'Screens/devwiki/Onboarding', parameters: { layout: 'fullscreen' }, globals: wireframe } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const steps = ['Project type', 'Your stack', 'Your system'];
function Step({ children }: { children: ReactNode }) {
  return (
    <FirstRunLayout brand={brand} title="Fill in your stack" lead="Pick what you know. devwiki fills in the rest, and says where each part came from." steps={steps} current={1}
      actions={<><Button variant="ghost">Back</Button><Button>Continue</Button></>}>
      {children}
    </FirstRunLayout>
  );
}
const filled = [
  { part: 'Routing', tech: 'ASP.NET Core routing', source: 'Implied', why: 'comes with ASP.NET Core' },
  { part: 'Entry point', tech: 'Program.cs', source: 'Implied', why: 'comes with ASP.NET Core' },
  { part: 'Data', tech: 'Dapper', source: 'Suggested', why: 'often paired with ASP.NET Core' },
];
function Completed() {
  return (
    <div className="gf-stack">
      <TagGroup label="You picked" tone="accent" items={[{ id: 'aspnet', label: 'ASP.NET Core' }, { id: 'sqlite', label: 'SQLite' }]} onRemove={() => {}} />
      <Card title="Filled in for you" variant="quiet">
        <ul className="gf-stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {filled.map((f) => (
            <li key={f.part} className="gf-cluster">
              <span><strong>{f.part}:</strong> {f.tech}, {f.why}.</span>
              <Tag tone={f.source === 'Implied' ? 'info' : 'accent'}>{f.source}</Tag>
              {f.source === 'Suggested' && <><Button variant="outline">{`Keep ${f.tech}`}</Button><Button variant="ghost">{`Change ${f.part}`}</Button></>}
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Not picked yet" variant="quiet" lead="Request: nothing yet. Common choices: an HTTP client, fetch, or a REST client in your editor.">
        <Tag tone="warn">Not set</Tag>
      </Card>
    </div>
  );
}

export const LoadingState: Story = { render: () => <Step><Loading what="Filling in your stack" /></Step> };
export const EmptyState: Story = {
  render: () => <Step><TextField label="Add a technology you use" kind="search" hint="For example ASP.NET Core, Express or Django." /></Step>,
};
export const ErrorState: Story = { render: () => <Step><Failed what="the stack suggestions" /></Step> };
export const SuccessState: Story = { render: () => <Step><Completed /></Step> };
export const SuccessStateMobile: Story = { globals: phone, render: () => <Step><Completed /></Step> };

// The approved wireframe in the devwiki theme (#18): only the theme global changes.
export const Production: Story = { ...SuccessState, globals: devwiki };
export const ProductionMobile: Story = { ...SuccessState, globals: { ...devwiki, ...phone } };
