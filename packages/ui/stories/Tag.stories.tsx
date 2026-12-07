import type { Meta, StoryObj } from '@storybook/react-vite';
import contract from '../contracts/Tag.contract.json';
import { Tag } from '../src/index.js';
import { Matrix, ThemeGrid } from './Matrix.js';

const meta = { title: 'Components/Tag', component: Tag, args: { children: 'Filed', tone: 'ok' } } satisfies Meta<typeof Tag>;
export default meta;
type Story = StoryObj<typeof meta>;

const matrix = (
  <Matrix
    contract={contract}
    propNames={{ variants: null, sizes: null }}
    render={(p) => <Tag children={String(p.tone ?? 'Tag')} {...p} />}
    states={{ removable: { tone: 'accent', onRemove: () => {}, children: 'Work' } }}
    notApplicable={{ disabled: 'a status label; remove the tag instead of disabling it' }}
  />
);

export const Playground: Story = {};
export const AllOptions: Story = { render: () => matrix };
export const AllThemes: Story = { render: () => <ThemeGrid>{matrix}</ThemeGrid> };
