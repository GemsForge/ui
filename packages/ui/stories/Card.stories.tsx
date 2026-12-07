import type { Meta, StoryObj } from '@storybook/react-vite';
import contract from '../contracts/Card.contract.json';
import { Card } from '../src/index.js';
import { Matrix, ThemeGrid } from './Matrix.js';

const meta = { title: 'Components/Card', component: Card, args: { title: 'This week', hint: 'Updated today', children: <p>12 entries</p> } } satisfies Meta<typeof Card>;
export default meta;
type Story = StoryObj<typeof meta>;

const matrix = (
  <Matrix
    contract={contract}
    render={(p) => <Card title="This week" hint="Updated today" {...p}><p>12 entries</p></Card>}
    states={{ 'with lead': { lead: 'A longer introduction under the title.' }, untitled: { title: undefined, hint: undefined } }}
    notApplicable={{ disabled: 'a container; its controls are disabled instead' }}
  />
);

export const Playground: Story = {};
export const AllOptions: Story = { render: () => matrix };
export const AllThemes: Story = { render: () => <ThemeGrid>{matrix}</ThemeGrid> };
