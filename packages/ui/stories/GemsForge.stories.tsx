import type { Meta, StoryObj } from '@storybook/react-vite';
import banner from '../contracts/BannerHeader.contract.json';
import card from '../contracts/Card.contract.json';
import glow from '../contracts/GlowCard.contract.json';
import { AppShell, BannerHeader, Button, Card, GlowCard } from '../src/index.js';
import { Matrix, ThemeGrid, variantOf } from './Matrix.js';

const meta = { title: 'GemsForge/GlowCard and BannerHeader', component: GlowCard, args: { title: 'This month', accent: true, children: <p>12 entries</p> } } satisfies Meta<typeof GlowCard>;
export default meta;
type Story = StoryObj<typeof meta>;

const na = { disabled: 'a container; its controls are disabled instead' };
const matrix = (
  <>
    <Matrix contract={variantOf(card, glow)} render={(p) => <GlowCard title="This month" {...p}><p>12 entries</p></GlowCard>} states={{ accent: { accent: true } }} notApplicable={na} />
    <Matrix
      contract={variantOf(card, banner)}
      render={(p) => <BannerHeader title="Journal" lead="Your entries this week, in one calm place." actions={<Button>New entry</Button>} {...p} />}
      states={{ 'no mark': { mark: false }, 'with art': { art: <svg width="120" height="72" viewBox="0 0 120 72"><circle cx="60" cy="36" r="30" fill="none" stroke="currentColor" opacity="0.3" /></svg> } }}
      notApplicable={na}
    />
  </>
);

export const Playground: Story = {};
export const AllOptions: Story = { render: () => matrix };
export const AllThemes: Story = { render: () => <ThemeGrid>{matrix}</ThemeGrid> };

/** The forest band (signature S3, #66): BannerHeader featured in AppShell's banner, edge to edge beside the
 * navigation, with the page title; one glow card leads the content below (S4). Synthetic content. */
export const ForestBand: Story = {
  parameters: { layout: 'fullscreen' },
  render: () => (
    <AppShell
      brand={<a href="#home" style={{ color: 'inherit', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', minHeight: 'var(--target-min)' }}>Journal</a>}
      actions={<Button variant="ghost">Account</Button>}
      nav={[
        { href: '#home', label: 'Home', current: true },
        { href: '#entries', label: 'Entries' },
        { href: '#settings', label: 'Settings' },
      ]}
      banner={<BannerHeader variant="featured" kicker="Journal" title="This week" titleLevel={1} lead="Your entries, in one calm place." actions={<Button variant="outline">New entry</Button>} />}
    >
      <div className="gf-stack">
        <GlowCard title="Today" accent><p>Two entries so far.</p></GlowCard>
        <Card title="Earlier" variant="quiet"><p>Five entries this week.</p></Card>
      </div>
    </AppShell>
  ),
};
