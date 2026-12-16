import type { Meta, StoryObj } from '@storybook/react-vite';
import contract from '../contracts/ProcessMap.contract.json';
import { ProcessMap } from '../src/index.js';
import { mapProps } from './dashboardSample.js';
import { Matrix, ThemeGrid } from './Matrix.js';

const meta = { title: 'Dashboard/ProcessMap', component: ProcessMap, args: mapProps } satisfies Meta<typeof ProcessMap>;
export default meta;
type Story = StoryObj<typeof meta>;

const matrix = (
  <Matrix
    contract={contract}
    propNames={{ variants: null, tones: null, sizes: null }}
    render={(p) => <ProcessMap {...mapProps} {...p} />}
    states={{ selected: { defaultSelected: 'handbook' }, highlighted: { highlight: ['handbook', 'fetch', 'reviewer'] } }}
    notApplicable={{ disabled: 'a map of choices; a box is never disabled, a broken one says so in words' }}
  />
);

export const Playground: Story = {};
/** A box chosen: its whole path lights up and the panel shows its details. */
export const Selected: Story = { args: { defaultSelected: 'handbook' } };
export const AllOptions: Story = { render: () => matrix };
export const AllThemes: Story = { render: () => <ThemeGrid>{matrix}</ThemeGrid> };
