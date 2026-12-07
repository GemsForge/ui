import type { Meta, StoryObj } from '@storybook/react-vite';
import contract from '../contracts/TextField.contract.json';
import { TextField } from '../src/index.js';
import { Matrix, ThemeGrid } from './Matrix.js';

const meta = { title: 'Components/TextField', component: TextField, args: { label: 'Email', kind: 'email', hint: 'We reply within a day.' } } satisfies Meta<typeof TextField>;
export default meta;
type Story = StoryObj<typeof meta>;

let n = 0;
const matrix = (
  <Matrix
    contract={contract}
    render={(p) => <TextField label="Email" kind="email" {...p} id={`tf-${n++}`} />}
    states={{
      filled: { defaultValue: 'alex@example.com' },
      invalid: { defaultValue: 'alex@', error: 'Enter an email address like name@example.com' },
      disabled: { defaultValue: 'alex@example.com', disabled: true },
      'read-only': { defaultValue: 'GF-0001', readOnly: true },
      required: { required: true },
      'with hint': { hint: 'We reply within a day.' },
      multiline: { multiline: true, label: 'Notes' },
      'width short': { width: 'short', label: 'Code' },
      'hidden label': { showLabel: false, placeholder: 'Search' },
    }}
  />
);

export const Playground: Story = {};
export const AllOptions: Story = { render: () => matrix };
export const AllThemes: Story = { render: () => <ThemeGrid>{matrix}</ThemeGrid> };
