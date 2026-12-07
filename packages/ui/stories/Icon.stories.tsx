import type { Meta, StoryObj } from '@storybook/react-vite';
import icon from '../contracts/Icon.contract.json';
import prism from '../contracts/PrismMark.contract.json';
import { Icon, PrismMark } from '../src/index.js';
import { Matrix, ThemeGrid, variantOf } from './Matrix.js';

const meta = { title: 'Components/Icon and PrismMark', component: Icon } satisfies Meta<typeof Icon>;
export default meta;
type Story = StoryObj<typeof meta>;

const star = <svg viewBox="0 0 20 20" width="100%" height="100%" fill="currentColor"><path d="M10 2l2.4 5 5.6.6-4.2 3.8 1.2 5.6L10 14.2 5 17l1.2-5.6L2 7.6l5.6-.6z" /></svg>;
const na = { disabled: 'decorative graphic' };
const matrix = (
  <>
    <Matrix contract={icon} render={(p) => <Icon {...p}>{star}</Icon>} states={{ labelled: { label: 'Starred' }, large: { size: 32 } }} notApplicable={na} />
    <Matrix contract={variantOf(icon, prism)} render={(p) => <PrismMark {...p} />} states={{ 'size 16': { size: 16 }, 'size 32 labelled': { size: 32, label: 'GemsForge' } }} notApplicable={na} />
  </>
);

export const Playground: Story = { args: { label: 'Starred', children: star } };
export const AllOptions: Story = { render: () => matrix };
export const AllThemes: Story = { render: () => <ThemeGrid>{matrix}</ThemeGrid> };
