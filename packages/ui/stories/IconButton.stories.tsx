import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import contract from '../contracts/IconButton.contract.json';
import { Card, IconButton } from '../src/index.js';
import { Matrix, ThemeGrid } from './Matrix.js';

// IconButton (GemsForge/ui#239). Synthetic content.
const draw = (d: string) => <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8"><path d={d} /></svg>;
const copy = draw('M7 7h9.5v9.5H7zM13 7V3.5H3.5V13H7');
const trash = draw('M3.5 5.5h13M8 5.5v-2h4v2M5 5.5l.8 11h8.4l.8-11M8.4 8.5v5M11.6 8.5v5');

const meta = { title: 'Components/IconButton', component: IconButton, args: { icon: copy, label: 'Copy' } } satisfies Meta<typeof IconButton>;
export default meta;
type Story = StoryObj<typeof meta>;

const matrix = (
  <Matrix
    contract={contract}
    render={(p) => <IconButton icon={copy} label="Copy" {...p} />}
    states={{ pressed: { pressed: true }, disabled: { disabled: true }, loading: { loading: true } }}
  />
);

/** Tab shows the name; Escape hides it and the focus stays. */
export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Copy' });
    const tip = () => canvasElement.ownerDocument.querySelector('[role="tooltip"]');
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await waitFor(() => expect(tip()).toHaveTextContent('Copy'));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(tip()).toBeNull());
    await expect(button).toHaveFocus();
  },
};
export const AllOptions: Story = { render: () => matrix };
export const AllThemes: Story = { render: () => <ThemeGrid>{matrix}</ThemeGrid> };

function Files() {
  const [said, setSaid] = useState('Nothing yet');
  return (
    <Card title="Files">
      <div className="gf-stack">
        {['Price list', 'Opening hours'].map((name) => (
          <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ flex: 1 }}>{name}</span>
            <IconButton variant="quiet" tone="primary" icon={copy} label={`Copy ${name}`} onPress={() => setSaid(`Copied ${name}`)} />
            <IconButton variant="quiet" tone="danger" icon={trash} label={`Move ${name} to trash`} onPress={() => setSaid(`Moved ${name} to trash`)} />
          </div>
        ))}
        <p role="status">{said}</p>
      </div>
    </Card>
  );
}
/** Quiet buttons that repeat; each name says which row it acts on. */
export const InRows: Story = { render: () => <Files /> };
