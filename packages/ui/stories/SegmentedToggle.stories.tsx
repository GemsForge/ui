import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import contract from '../contracts/SegmentedToggle.contract.json';
import { Card, SegmentedToggle, type SegmentedToggleProps } from '../src/index.js';
import { Matrix, ThemeGrid } from './Matrix.js';

// SegmentedToggle (GemsForge/ui#227). Synthetic content.
const period = [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }];
const long = [
  { value: 'all', label: 'All entries' },
  { value: 'notes', label: 'Short notes' },
  { value: 'guided', label: 'Guided reflections' },
  { value: 'saved', label: 'Saved for later' },
];

/** Holds the value, as an app would. */
function Example({ value, onChange, ...props }: SegmentedToggleProps) {
  const [chosen, setChosen] = useState(value);
  return <SegmentedToggle {...props} value={chosen} onChange={(v) => { setChosen(v); onChange(v); }} />;
}

const meta = {
  title: 'Components/SegmentedToggle',
  component: SegmentedToggle,
  args: { label: 'Insights period', options: period, value: 'week', onChange: () => {} },
  render: (args) => <Example {...args} />,
} satisfies Meta<typeof SegmentedToggle>;
export default meta;
type Story = StoryObj<typeof meta>;

const matrix = () => (
  <Matrix
    contract={contract}
    propNames={{ variants: null, tones: null, sizes: null }}
    render={(p) => <Example label="Insights period" options={period} value="week" onChange={() => {}} {...p} />}
    states={{ selected: { value: 'month' }, 'long labels': { label: 'Entries filter', options: long, value: 'guided' } }}
    notApplicable={{ disabled: 'every option can be chosen; leave out one that does not apply' }}
  />
);

/** Tab reaches each option; Enter and Space choose it, and focus stays where it was. */
export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const option = (name: string) => canvas.getByRole('button', { name });
    await userEvent.tab();
    await expect(option('Week')).toHaveFocus();
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await expect(option('Month')).toHaveAttribute('aria-pressed', 'true');
    await expect(option('Week')).toHaveAttribute('aria-pressed', 'false');
    await expect(option('Month')).toHaveFocus();
    await userEvent.tab();
    await userEvent.keyboard(' ');
    await expect(option('Year')).toHaveAttribute('aria-pressed', 'true');
  },
};
export const AllOptions: Story = { render: () => matrix() };
export const AllThemes: Story = { render: () => <ThemeGrid>{matrix()}</ThemeGrid> };

function Filtered() {
  const [view, setView] = useState('all');
  return (
    <Card title="Entries">
      <div className="gf-stack">
        {/* A stack stretches its children; the div keeps the control as wide as its options. */}
        <div>
          <SegmentedToggle label="Entries filter" options={long} value={view} onChange={setView} controls="entries-region" />
        </div>
        <p id="entries-region" aria-live="polite">Showing: {long.find((o) => o.value === view)?.label}</p>
      </div>
    </Card>
  );
}
/** Changes the region below it; four long options wrap on a phone. */
export const FiltersARegion: Story = { render: () => <Filtered /> };
