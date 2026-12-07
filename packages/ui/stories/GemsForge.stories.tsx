import type { Meta, StoryObj } from '@storybook/react-vite';
import banner from '../contracts/BannerHeader.contract.json';
import card from '../contracts/Card.contract.json';
import glow from '../contracts/GlowCard.contract.json';
import { BannerHeader, Button, GlowCard } from '../src/index.js';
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
