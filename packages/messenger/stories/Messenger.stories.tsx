import { useState, type ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { AppShell, type AppShellNavItem } from '@gemsforge/ui';
import { Messenger, type MessengerProps } from '../src/react/index.js';
import { ALL_ON, sampleFetch, type SampleOptions } from './sample.js';
import '../styles.css';

// The shared messenger (GemsForge/ui#207). Contract: Messenger.screen.json beside this file. Every story runs the real
// API handler over an in-memory store with synthetic people, so replies, notes and statuses work and nothing is sent.
const meta = { title: 'Messenger', parameters: { layout: 'fullscreen' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const nav: AppShellNavItem[] = [{ href: '#pages', label: 'Pages' }, { href: '#messages', label: 'Messages', current: true }, { href: '#settings', label: 'Settings' }];
const channelNames = { form: 'Contact form', email: 'Email' };

function Site({ children }: { children: ReactNode }) {
  return <AppShell brand={<a href="#home" style={{ color: 'inherit', display: 'inline-flex', alignItems: 'center', minHeight: 44 }}>Example Site</a>} nav={nav}>{children}</AppShell>;
}
function Demo({ sample, ...props }: { sample?: SampleOptions } & Omit<MessengerProps, 'fetch'>) {
  const [send] = useState(() => sampleFetch(sample));
  return <Messenger channelNames={channelNames} fetch={send} {...props} />;
}
const framed = (props: Parameters<typeof Demo>[0] = {}) => () => <Site><h1 className="gf-visually-hidden">Messages</h1><Demo {...props} /></Site>;
const fullWidth = (props: Parameters<typeof Demo>[0] = {}) => () => <main><h1 className="gf-visually-hidden">Messages</h1><Demo style={{ '--msgr-height': '100dvh' } as MessengerProps['style']} {...props} /></main>;

const openRow = async (root: HTMLElement, name: RegExp) => {
  const row = await within(root).findByRole('row', { name });
  await userEvent.click(row);
  await within(root).findByRole('region', { name: 'Messages' });
};
const never = () => new Promise<Response>(() => {});
const failure = (error: string, status = 500) => Response.json({ error }, { status });

export const LoadingState: Story = { render: framed({ sample: { intercept: never } }) };
export const EmptyState: Story = { render: framed({ sample: { empty: true } }) };
export const ErrorState: Story = { render: framed({ sample: { intercept: () => failure('Something went wrong. Please try again.') } }) };
export const SuccessState: Story = { render: framed() };

/** The whole window: the statuses move to a rail, and a conversation is open beside the list. */
export const ListAndConversation: Story = {
  render: fullWidth(),
  play: ({ canvasElement }) => openRow(canvasElement, /^Ada Example/),
};
export const NothingFound: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    await userEvent.type(within(canvasElement).getByRole('searchbox'), 'zebra');
    await within(canvasElement).findByText('Nothing found.');
  },
};
export const FiltersOpen: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('row', { name: /^Ada Example/ });
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Filters' }));
    await userEvent.selectOptions(within(canvasElement).getByLabelText('Source'), 'email');
    await waitFor(() => expect(within(canvasElement).queryByRole('row', { name: /^Grace Sample/ })).toBeNull());
  },
};
export const EmailNotConnected: Story = {
  render: fullWidth({ connectHref: '#connect', sample: { emailConnected: () => false } }),
  play: ({ canvasElement }) => openRow(canvasElement, /^Grace Sample/),
};
export const ReplyNotSent: Story = {
  render: fullWidth({ sample: { intercept: (_method, path) => (path.endsWith('/replies') ? failure('The email wasn’t sent. Please try again.', 502) : undefined) } }),
  play: async ({ canvasElement }) => {
    await openRow(canvasElement, /^Grace Sample/);
    await userEvent.type(within(canvasElement).getByLabelText('Your reply to Grace'), 'Yes, ten to four.');
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Send' }));
    await within(canvasElement).findByRole('alert');
  },
};
/** Someone who left only a phone number: notes and a next action, but no Send. */
export const PhoneOnly: Story = {
  render: fullWidth(),
  play: ({ canvasElement }) => openRow(canvasElement, /^Lin Placeholder/),
};
/** Every optional feature off: only reading, search and statuses are left. */
export const FeaturesOff: Story = {
  render: fullWidth({ sample: { features: {} } }),
  play: ({ canvasElement }) => openRow(canvasElement, /^Omar Testcase/),
};
export const LongList: Story = { render: fullWidth({ sample: { extra: 60, settings: { pageSize: 25 } } }) };
/** Opening someone far down never moves the list. Where only one pane fits, Back returns to the same place and row. */
export const KeepsYourPlace: Story = {
  render: fullWidth({ sample: { extra: 60 } }),
  play: async ({ canvasElement }) => {
    const row = await within(canvasElement).findByRole('row', { name: /^Person 30 Example/ });
    const scroller = canvasElement.querySelector<HTMLElement>('.msgr-scroll')!;
    row.scrollIntoView({ block: 'center' });
    const place = scroller.scrollTop;
    await expect(place).toBeGreaterThan(500);
    await openRow(canvasElement, /^Person 30 Example/);
    const back = canvasElement.querySelector<HTMLElement>('.msgr-back button')!;
    if (back.offsetParent) {
      await expect(within(canvasElement).getByRole('heading', { name: 'Question 30' })).toHaveFocus();
      await userEvent.click(back);
      await waitFor(() => expect(within(canvasElement).getByRole('row', { name: /^Person 30 Example/ })).toHaveFocus());
    }
    await expect(scroller.scrollTop).toBe(place);
  },
};
/** A client site: its own theme and its own words, with nothing changed in the package. */
export const ClientTheme: Story = {
  render: fullWidth({
    'data-theme': 'espresso',
    words: { send: 'Send reply', note: 'Team note', nextAction: 'To do', next: 'To do', addNextAction: 'Add to do', sendHint: 'Sends from hello@example.com', statuses: { 'needs-reply': 'Waiting', replied: 'Answered' } },
    sample: { features: { ...ALL_ON, spam: false } },
  } as Parameters<typeof Demo>[0]),
  play: ({ canvasElement }) => openRow(canvasElement, /^Omar Testcase/),
};
