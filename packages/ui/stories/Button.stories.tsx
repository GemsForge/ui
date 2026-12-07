import type { Meta, StoryObj } from '@storybook/react-vite';
import contract from '../contracts/Button.contract.json';
import { Button } from '../src/index.js';
import { Matrix, ThemeGrid } from './Matrix.js';

const meta = { title: 'Components/Button', component: Button, args: { children: 'Save' } } satisfies Meta<typeof Button>;
export default meta;
type Story = StoryObj<typeof meta>;

const star = <svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M10 2l2.4 5 5.6.6-4.2 3.8 1.2 5.6L10 14.2 5 17l1.2-5.6L2 7.6l5.6-.6z" /></svg>;
const matrix = (
  <Matrix
    contract={contract}
    render={(p) => <Button children="Save" {...p} />}
    states={{ pressed: { pressed: true }, disabled: { disabled: true }, loading: { loading: true }, 'with icon': { startIcon: star }, 'icon only': { label: 'Favourite', startIcon: star, children: null }, link: { href: '#x', variant: 'outline' } }}
  />
);

export const Playground: Story = {};
export const AllOptions: Story = { render: () => matrix };
export const AllThemes: Story = { render: () => <ThemeGrid>{matrix}</ThemeGrid> };
