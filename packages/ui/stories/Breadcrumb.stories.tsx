import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import contract from '../contracts/Breadcrumb.contract.json';
import { AppShell, Breadcrumb, Card, DashboardLayout, PrismMark } from '../src/index.js';
import { Matrix, ThemeGrid } from './Matrix.js';

// Breadcrumb (GemsForge/ui#189). Synthetic content.
const items = [{ href: '#studio', label: 'Studio' }, { href: '#content', label: 'Content' }, { label: 'Pages' }];
const long = [
  { href: '#studio', label: 'Studio' },
  { href: '#content', label: 'Content and media' },
  { href: '#guides', label: 'Guides for new clients' },
  { href: '#onboarding', label: 'Onboarding' },
  { label: 'How to prepare your brand files before the first call' },
];
const meta = { title: 'Components/Breadcrumb', component: Breadcrumb, args: { items } } satisfies Meta<typeof Breadcrumb>;
export default meta;
type Story = StoryObj<typeof meta>;

// Each cell names its own navigation, so the landmarks on the page stay unique.
let cell = 0;
const matrix = () => (
  <Matrix
    contract={contract}
    propNames={{ variants: null, tones: null, sizes: null }}
    render={(p) => <Breadcrumb items={items} label={`Example trail ${++cell}`} {...p} />}
    states={{ current: {}, 'long trail': { items: long }, 'level without a page': { items: [{ href: '#studio', label: 'Studio' }, { label: 'Archive' }, { label: 'Spring notes' }] } }}
    notApplicable={{ disabled: 'links are never disabled; a level with no page of its own is plain text' }}
  />
);

/** Tab stops at each level above the current page, and never on the page itself. */
export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Studio' })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Content' })).toHaveFocus();
    await expect(canvas.queryByRole('link', { name: 'Pages' })).toBeNull();
    await expect(canvas.getByText('Pages')).toHaveAttribute('aria-current', 'page');
  },
};
export const AllOptions: Story = { render: () => matrix() };
export const AllThemes: Story = { render: () => <ThemeGrid>{matrix()}</ThemeGrid> };
/** Above the page title inside AppShell, with a trail long enough to wrap on a phone. */
export const InAppShell: Story = {
  parameters: { layout: 'fullscreen' },
  render: () => (
    <AppShell
      brand={<a href="#studio" className="gf-cluster" style={{ color: 'inherit', textDecoration: 'none', minHeight: 'var(--target-min)' }}><PrismMark size={20} />Studio</a>}
      nav={[{ href: '#home', label: 'Home' }, { href: '#content', label: 'Content', current: true }, { href: '#settings', label: 'Settings' }]}
    >
      <Breadcrumb items={long} />
      <DashboardLayout title="How to prepare your brand files before the first call" lead="Draft, edited this week.">
        <Card title="Outline"><p>Logos, colours, fonts and two sites you like.</p></Card>
      </DashboardLayout>
    </AppShell>
  ),
};
/** On a dark surface the links and the current page take the on-dark colours. */
export const OnDark: Story = {
  render: () => <div className="gf-inverse" style={{ padding: 24 }}><Breadcrumb items={items} /></div>,
};
