import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import contract from '../contracts/Dialog.contract.json';
import { Button, Dialog, type DialogProps } from '../src/index.js';
import { Matrix } from './Matrix.js';

// A modal dialog sits in the browser's top layer, so only one shows at a time: themes and modes come from
// the toolbar here rather than a side-by-side grid.
function Demo(props: Partial<DialogProps>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button tone={props.tone === 'danger' ? 'danger' : 'primary'} onClick={() => setOpen(true)}>
        Open {props.tone ?? 'neutral'} {props.width ?? 'md'}
      </Button>
      <Dialog
        title="Delete entry?"
        description="This can't be undone."
        {...props}
        open={open}
        onClose={() => setOpen(false)}
        actions={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button tone={props.tone === 'danger' ? 'danger' : 'primary'} onClick={() => setOpen(false)}>Delete</Button>
          </>
        }
      />
    </>
  );
}

const meta = { title: 'Components/Dialog', component: Demo } satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = { args: { tone: 'danger' } };
export const AllOptions: Story = {
  render: () => (
    <Matrix
      contract={contract}
      render={(p) => <Demo {...p} />}
      states={{ small: { width: 'sm' }, large: { width: 'lg' }, 'not dismissible': { dismissible: false }, 'with body': { children: <p>Entries in this folder move to Unsorted.</p> } }}
      notApplicable={{ disabled: 'a container; its buttons are disabled instead' }}
    />
  ),
};
/**
 * Keyboard flow: open, focus lands on the first action (Cancel), Enter closes, focus returns to the opener.
 * Escape is checked with a real browser key press by the Storybook smoke (scripts/smoke-storybook.mjs): the
 * simulated keys used here don't fire the native dialog's cancel event.
 */
export const KeyboardFlow: Story = {
  args: { tone: 'danger' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const opener = canvas.getByRole('button', { name: /open/i });
    await userEvent.click(opener);
    const dialog = within(canvasElement.ownerDocument.body).getByRole('dialog', { name: 'Delete entry?' });
    await waitFor(() => expect(dialog).toBeVisible()); // after the opening fade
    await expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(opener).toHaveFocus());
    await expect(dialog).not.toHaveAttribute('open');
  },
};
