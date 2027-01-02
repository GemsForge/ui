// Checklist (GemsForge/ui#158): the contract matrix, every theme in light and dark, and an interactive list
// that folds when the last step is ticked and opens again when one is unticked. Synthetic data only.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ReactNode } from 'react';
import checklist from '../contracts/Checklist.contract.json';
import { Checklist, type ChecklistItem } from '../src/index.js';
import { Matrix, ThemeGrid } from './Matrix.js';

const meta = { title: 'Components/Checklist', parameters: { layout: 'fullscreen' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const pad = (children: ReactNode) => <div className="gf-wrap gf-stack" style={{ paddingBlock: 24 }}>{children}</div>;
const titles = ['Open the app and choose the workspace folder for this project', 'Pick how it asks before changing files', 'Send your first message', 'Try your first real task'];
const some: ChecklistItem[] = titles.map((title, i) => ({ title, done: i < 2 }));
const all: ChecklistItem[] = titles.map((title) => ({ title, done: true }));

const matrix = (
  <Matrix
    contract={checklist}
    propNames={{ variants: null, tones: null, sizes: 'density' }}
    render={(p) => <Checklist label="Setup steps" noun="setup steps" items={some} {...p} />}
    states={{ 'all-done': { items: all }, 'all-done-open': { items: all, defaultOpen: true } }}
    notApplicable={{ disabled: 'a checklist is never turned off; its page owns the ticks' }}
  />
);

export const AllOptions: Story = { render: () => pad(matrix) };
export const AllThemes: Story = { render: () => pad(<ThemeGrid>{matrix}</ThemeGrid>) };

function Live() {
  const [done, setDone] = useState<boolean[]>(titles.map((_, i) => i < 3));
  const items = titles.map((t, i) => ({
    title: (
      <label style={{ display: 'inline-flex', gap: 8, alignItems: 'center', minHeight: 'var(--target-min)' }}>
        <input type="checkbox" checked={done[i]} onChange={(e) => setDone(done.map((d, j) => (j === i ? e.target.checked : d)))} />
        {t}
      </label>
    ),
    done: done[i],
  }));
  return <Checklist label="Setup steps" noun="setup steps" items={items} />;
}
/** Tick the last box: the list folds. Open it and untick a box: it stays open. */
export const Interactive: Story = { render: () => pad(<Live />) };
