import { useState, type ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { AppShell, Button, Card, DashboardLayout, FlowMap, NextUp, SectionHeading, SegmentedToggle, StatusTable, WorkBoard, type AppShellNavItem } from '../../src/index.js';
import { flowSteps, workColumns, workCounts, workGroups } from '../scanSample.js';

// The reference for the default screen look (GemsForge/ui#301): what needs you first, a grouped table in strong status
// color, which can show as a board, with icons, logos and initials, and a flow map. Copy it to start an app screen. Synthetic content only.
const meta = { title: 'Screens/WorkToday', parameters: { layout: 'fullscreen' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const nav: AppShellNavItem[] = [
  { href: '#today', label: 'Today', current: true },
  { href: '#clients', label: 'Clients' },
  { href: '#settings', label: 'Settings' },
];
const brand = <a href="#today" className="gf-cluster" style={{ color: 'inherit', textDecoration: 'none', minHeight: 'var(--target-min)' }}>Sample Practice</a>;
const full = { gridColumn: '1 / -1' };

function Screen({ children }: { children: ReactNode }) {
  return (
    <AppShell brand={brand} nav={nav}>
      <DashboardLayout title="Today">
        <div className="gf-stack" style={{ ...full, minWidth: 0 }}>{children}</div>
      </DashboardLayout>
    </AppShell>
  );
}

/** The grouped table, with a button that shows the same work as a board. */
function Work() {
  const [view, setView] = useState<'table' | 'board'>('table');
  return (
    <div className="gf-stack">
      <SegmentedToggle label="Show work as" options={[{ value: 'table', label: 'Table' }, { value: 'board', label: 'Board' }]} value={view} onChange={setView} controls="work" style={{ justifySelf: 'start' }} />
      <div id="work">
        {view === 'table' ? (
          <StatusTable caption="Work by status" captionHidden rowHeader="Client" columns={workColumns} groups={workGroups} rowWords="hidden" emphasis="strong" />
        ) : (
          <WorkBoard label="Work by status" columns={workColumns} groups={workGroups} headingLevel={2} />
        )}
      </div>
    </div>
  );
}
const how = (
  <section className="gf-stack">
    <SectionHeading icon="map" title="How a return gets filed" />
    <FlowMap label="How a return gets filed" steps={flowSteps} />
  </section>
);

export const LoadingState: Story = {
  render: () => <Screen><Card title="Today's work" aria-busy="true"><p>Loading today's work…</p></Card></Screen>,
};
export const EmptyState: Story = {
  render: () => (
    <Screen>
      <NextUp icon="check" title="Nothing needs you today">New work shows here when a client sends papers.</NextUp>
      {how}
    </Screen>
  ),
};
export const ErrorState: Story = {
  render: () => (
    <Screen>
      <NextUp title="Today's work didn't load" action={<Button>Try again</Button>}>Check your connection, then try again.</NextUp>
    </Screen>
  ),
};
export const SuccessState: Story = {
  render: () => (
    <Screen>
      <NextUp title="2 clients need you today" action={<Button>Call Jordan</Button>} counts={workCounts}>
        Start with Jordan Ellis: a form is missing and the return is late.
      </NextUp>
      <Work />
      {how}
    </Screen>
  ),
};
/** The same work after pressing Board. */
export const BoardView: Story = {
  ...SuccessState,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Board' }));
    await expect(within(canvasElement).getByRole('region', { name: 'Work by status' })).toBeVisible();
  },
};
