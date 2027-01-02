import type { ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { AppShell, Button, Card, DashboardLayout, PrismMark, type AppShellNavItem } from '../../src/index.js';

// The reference screen for screen contracts (GemsForge/ui#16): EntriesDashboard.screen.json beside this
// file says what fills each region, and there is one story per state. Synthetic content only.
const meta = { title: 'Screens/EntriesDashboard', parameters: { layout: 'fullscreen' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const nav: AppShellNavItem[] = [
  { href: '#home', label: 'Home', current: true },
  { href: '#entries', label: 'Entries' },
  { href: '#settings', label: 'Settings' },
];
const brand = (
  <a href="#home" className="gf-cluster" style={{ color: 'inherit', textDecoration: 'none', minHeight: 'var(--target-min)' }}>
    <PrismMark size={20} />
    Logbook
  </a>
);
const entries = ['Morning pages', 'Client call notes', 'Weekly review', 'Reading list', 'Trip ideas'];

function Screen({ figures, children }: { figures: [string, string, string]; children: ReactNode }) {
  return (
    <AppShell brand={brand} actions={<Button variant="ghost">Account</Button>} nav={nav}>
      <DashboardLayout
        title="Good morning"
        lead="Your week at a glance."
        actions={<Button>New entry</Button>}
        metrics={figures.map((f) => <Card key={f} title={f} variant="quiet" />)}
      >
        {children}
      </DashboardLayout>
    </AppShell>
  );
}

export const LoadingState: Story = {
  render: () => (
    <Screen figures={['Entries: loading', 'Streak: loading', 'Drafts: loading']}>
      <Card title="Recent" aria-busy="true"><p>Loading entries…</p></Card>
    </Screen>
  ),
};
export const EmptyState: Story = {
  render: () => (
    <Screen figures={['0 entries', 'No streak yet', '0 drafts']}>
      <Card title="No entries yet"><p>Write your first entry.</p><Button>New entry</Button></Card>
    </Screen>
  ),
};
export const ErrorState: Story = {
  render: () => (
    <Screen figures={['12 entries', '5-day streak', '3 drafts']}>
      <Card title="Couldn't load entries"><p>Check your connection, then try again.</p><Button variant="outline">Try again</Button></Card>
    </Screen>
  ),
};
export const SuccessState: Story = {
  render: () => (
    <Screen figures={['12 entries', '5-day streak', '3 drafts']}>
      <Card title="Recent"><ul>{entries.map((e) => <li key={e}><a href="#entry">{e}</a></li>)}</ul></Card>
    </Screen>
  ),
};
