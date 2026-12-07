import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import contract from '../contracts/TagGroup.contract.json';
import { TagGroup, type TagGroupItem } from '../src/index.js';
import { Matrix, ThemeGrid } from './Matrix.js';

// Synthetic filters and categories only.
const filters: TagGroupItem[] = [
  { id: 'open', label: 'Open' },
  { id: 'work', label: 'Work' },
  { id: 'due', label: 'Due this week' },
];

const meta = {
  title: 'Components/TagGroup',
  component: TagGroup,
  args: { label: 'Active filters', items: filters, tone: 'accent' },
} satisfies Meta<typeof TagGroup>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Removing a tag takes it out of items, as a real filter bar would. */
function RemovableFilters() {
  const [items, setItems] = useState(filters);
  return <TagGroup label="Active filters" tone="accent" items={items} onRemove={(keys) => setItems((list) => list.filter((i) => !keys.has(i.id)))} />;
}

const matrix = (
  <Matrix
    contract={contract}
    propNames={{ variants: null }}
    render={(p) => <TagGroup label={`Tone ${String(p.tone ?? 'neutral')}`} items={filters.slice(0, 2)} {...p} />}
    states={{
      selected: { label: 'Category', selectionMode: 'single', defaultSelectedKeys: ['work'] },
      disabled: { label: 'Removable, one disabled', onRemove: () => {}, disabledKeys: ['work'] },
    }}
  />
);

export const Playground: Story = {};
export const Removable: Story = { render: () => <RemovableFilters /> };
export const AllOptions: Story = { render: () => matrix };
export const AllThemes: Story = { render: () => <ThemeGrid>{matrix}</ThemeGrid> };
