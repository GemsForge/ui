import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent, userEvent, within } from 'storybook/test';
import workspaceContract from '../contracts/Workspace.contract.json';
import surfaceContract from '../contracts/EditSurface.contract.json';
import textContract from '../contracts/EditableText.contract.json';
import { Button, EditableText, EditSurface, TextField, Workspace, type EditableTextProps, type WorkspaceSection } from '../src/index.js';
import { Matrix, ThemeGrid } from './Matrix.js';

// Workspace, EditSurface and EditableText (GemsForge/ui#292): a utility page built from the three. Synthetic content.
const sections = [
  { value: 'page', label: 'Booking page' },
  { value: 'hours', label: 'Hours', badge: '1 to fix' },
  { value: 'services', label: 'Services' },
  { value: 'off', label: 'Days off' },
] as const satisfies readonly WorkspaceSection[];
type Section = (typeof sections)[number]['value'];

const dot = <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="10" cy="10" r="7" /><path d="M10 6v4l3 2" /></svg>;

const saved = { heading: 'Book a visit', message: 'Pick a time that suits you. We will email you a confirmation.', button: 'Choose a time' };

function BookingPage({ start = 'page' as Section, icons = false }) {
  const [section, setSection] = useState<Section>(start);
  const [draft, setDraft] = useState(saved);
  const [live, setLive] = useState(saved);
  const set = (key: keyof typeof saved) => (value: string) => setDraft((d) => ({ ...d, [key]: value }));
  const changed = JSON.stringify(draft) !== JSON.stringify(live);
  return (
    <Workspace label="Booking sections" sections={icons ? sections.map((s) => ({ ...s, icon: dot })) : sections} value={section} onChange={setSection}>
      {section === 'page' ? (
        <EditSurface title="Booking page" status={changed ? 'Unsaved changes' : 'Saved'} actions={<Button disabled={!changed} onPress={() => setLive(draft)}>Publish</Button>}>
          <div style={{ display: 'grid', gap: 20, justifyItems: 'center', textAlign: 'center' }}>
            <EditableText as="h3" label="Heading" value={draft.heading} onChange={set('heading')} style={{ margin: 0 }} />
            <EditableText as="p" label="Message" multiline value={draft.message} onChange={set('message')} style={{ margin: 0 }} />
            <EditableText className="gf-btn" label="Button" value={draft.button} onChange={set('button')} />
          </div>
        </EditSurface>
      ) : (
        <>
          <h2 style={{ marginTop: 0 }}>{sections.find((s) => s.value === section)?.label}</h2>
          {section === 'hours' ? <TextField label="Weekdays" defaultValue="9:00 AM to 5:00 PM" /> : <p>A short form goes here.</p>}
        </>
      )}
    </Workspace>
  );
}

function Text({ value, onChange, ...props }: Partial<EditableTextProps>) {
  const [text, setText] = useState(value ?? 'Book a visit');
  return <EditableText label="Heading" {...props} value={text} onChange={(v) => { setText(v); onChange?.(v); }} />;
}

const meta = { title: 'Components/Workspace', render: () => <BookingPage /> } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** Change the heading, undo it with Escape, publish, then open another section with the keyboard. */
export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const heading = canvas.getByRole('textbox', { name: 'Heading' });
    await userEvent.click(heading);
    // userEvent can't type into plaintext-only text yet, so change it and say so, as the browser does.
    heading.textContent = `${saved.heading} today`;
    await fireEvent.input(heading);
    await expect(canvas.getByRole('status')).toHaveTextContent('Unsaved changes');
    await userEvent.keyboard('{Escape}');
    await expect(heading).toHaveTextContent(saved.heading);
    await expect(canvas.getByRole('status')).toHaveTextContent('Saved');
    await expect(canvas.getByRole('heading', { level: 3 })).toContainElement(heading);
    canvas.getByRole('button', { name: /Hours/ }).focus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('button', { name: /Hours/ })).toHaveAttribute('aria-current', 'true');
    await expect(canvas.getByLabelText('Weekdays')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Booking page' }));
  },
};

/** With icons the menu is a compact grid on a phone. */
export const WithIcons: Story = { render: () => <BookingPage icons /> };

const matrix = () => (
  <div style={{ display: 'grid', gap: 32 }}>
    <Matrix contract={workspaceContract} render={(p) => <BookingPage {...p} />}
      states={{ current: { start: 'services' }, badge: {} }}
      notApplicable={{ disabled: 'leave out a section that does not apply', narrow: 'open the story at a phone width' }} />
    <Matrix contract={surfaceContract} render={(p) => <EditSurface title="Thank-you email" {...p}><p>Thanks for your message.</p></EditSurface>}
      states={{ 'saved-status': { status: 'Unsaved changes', actions: <Button>Save</Button> } }}
      notApplicable={{ disabled: 'set readOnly on its texts' }} />
    <Matrix contract={textContract} render={(p) => <Text {...p} />}
      states={{ empty: { value: '' }, invalid: { invalid: true }, 'read-only': { readOnly: true }, multiline: { multiline: true, value: 'First line\nSecond line' } }}
      notApplicable={{ disabled: 'use readOnly' }} />
  </div>
);
export const AllOptions: Story = { render: matrix };
export const AllThemes: Story = { render: () => <ThemeGrid>{matrix()}</ThemeGrid> };
