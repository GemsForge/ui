import { useState, type ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { AppShell, type AppShellNavItem } from '@gemsforge/ui';
import { Messenger, type MessengerProps } from '../src/react/index.js';
import type { Messenger as Server } from '../src/server.js';
import { ALL_ON, sampleFetch, type SampleOptions } from './sample.js';
import '../styles.css';

// The shared messenger (GemsForge/ui#207, #208). Contract: Messenger.screen.json beside this file. Every story runs the real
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
/** A site's own tools for this person, beside the reply tools. */
export const OwnLinks: Story = {
  render: fullWidth({ links: ({ email }) => (email ? [{ label: 'Invoices', href: `#invoices-${encodeURIComponent(email)}` }] : []) }),
  play: async ({ canvasElement }) => {
    await openRow(canvasElement, /^Ada Example/);
    await expect(await within(canvasElement).findByRole('link', { name: 'Invoices' })).toHaveAttribute('href', '#invoices-ada%40example.com');
  },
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
/** A reply saved in the owner's own mailbox: the link opens it, and the conversation still needs a reply. */
export const DraftSaved: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    await openRow(canvasElement, /^Omar Testcase/);
    await userEvent.type(within(canvasElement).getByLabelText('Your reply to Omar'), 'A sign that size is 140.');
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Save draft' }));
    await expect((await within(canvasElement).findAllByRole('link', { name: 'Open draft' }))[0]).toHaveAttribute('href', 'https://mail.example.com/drafts/1');
    await expect(within(canvasElement).getByRole('combobox', { name: 'Status' })).toHaveValue('needs-reply');
  },
};
export const DraftNotSaved: Story = {
  render: fullWidth({ sample: { intercept: (_method, path) => (path.endsWith('/drafts') ? failure('The draft wasn’t saved. Please try again.', 502) : undefined) } }),
  play: async ({ canvasElement }) => {
    await openRow(canvasElement, /^Omar Testcase/);
    await userEvent.type(within(canvasElement).getByLabelText('Your reply to Omar'), 'A sign that size is 140.');
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Save draft' }));
    await within(canvasElement).findByRole('alert');
  },
};
/** Files that came with an email. One type stays in the mailbox. */
export const FilesReceived: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    await openRow(canvasElement, /^Omar Testcase/);
    await expect(root.getByRole('button', { name: /^Download garden-sketch\.pdf 248 kB/ })).toBeVisible();
    await expect(root.queryByRole('button', { name: /measurements\.zip/ })).toBeNull();
    await expect(root.getByText('Open it in your mailbox.')).toBeVisible();
  },
};
export const FileNotOpened: Story = {
  render: fullWidth({ sample: { intercept: (_method, path) => (path.includes('/files/') ? failure('That file is no longer in your mailbox.', 404) : undefined) } }),
  play: async ({ canvasElement }) => {
    await openRow(canvasElement, /^Omar Testcase/);
    await userEvent.click(within(canvasElement).getByRole('button', { name: /^Download garden-sketch\.pdf/ }));
    await expect(await within(canvasElement).findByRole('alert')).toHaveTextContent('That file is no longer in your mailbox.');
  },
};
/** The browser's own window can't be used here, so the files go straight to the field behind the button. */
const attach = (root: HTMLElement, ...files: File[]) => {
  const input = root.querySelector<HTMLInputElement>('input[type=file]')!;
  const picked = new DataTransfer();
  for (const file of files) picked.items.add(file);
  input.files = picked.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
};
const quote = () => new File(['%PDF-1.4\n', new Uint8Array(182_000)], 'quote.pdf');
const example = () => new File([Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]), new Uint8Array(912_000)], 'a sign we made last spring.jpg');
/** Two files wait beside the reply, each with a way to take it off. A program is refused, and the screen says what is allowed. */
export const FilesAttached: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    await openRow(canvasElement, /^Omar Testcase/);
    await userEvent.type(root.getByLabelText('Your reply to Omar'), 'Hi Omar, here is the quote and an example.');
    attach(canvasElement, quote(), example(), new File(['MZ'], 'price list.pdf.exe'));
    await expect(await root.findByRole('alert')).toHaveTextContent(/^Not attached: price list\.pdf\.exe\. Allowed: pdf, /);
    await expect(root.getAllByRole('button', { name: /^Remove / })).toHaveLength(2);
  },
};
export const FilesSent: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    await openRow(canvasElement, /^Omar Testcase/);
    await userEvent.type(root.getByLabelText('Your reply to Omar'), 'Hi Omar, here is the quote.');
    attach(canvasElement, quote(), example());
    await userEvent.click(await root.findByRole('button', { name: 'Remove a sign we made last spring.jpg' }));
    await expect(root.getByRole('button', { name: 'Remove quote.pdf' })).toHaveFocus();
    await userEvent.click(root.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(root.getByText('Sent.')).toBeVisible());
    await expect(await within(root.getByRole('region', { name: 'Messages' })).findByText(/^quote\.pdf/)).toBeVisible();
    await expect(root.queryByRole('button', { name: /^Remove / })).toBeNull();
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
/** The messenger behind each story below, so a message can arrive while it is open. */
const server: { now?: Server } = {};
const live = (sample: SampleOptions = {}) => fullWidth({ refreshSeconds: 0.5, sample: { ...sample, onMessenger: (messenger) => { server.now = messenger; } } });
const writes = (name: string, topic: string, text: string) => server.now!.receive({ name, email: `${name.split(' ')[0]!.toLowerCase()}@example.com`, topic, text, channel: 'email' });

/** Someone writes while the owner is far down the list: nothing moves, and one button shows the new message. */
export const NewMessages: Story = {
  render: live({ extra: 60 }),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    const row = await root.findByRole('row', { name: /^Person 30 Example/ });
    const scroller = canvasElement.querySelector<HTMLElement>('.msgr-scroll')!;
    row.scrollIntoView({ block: 'center' });
    const place = scroller.scrollTop;
    await writes('Noor Newcomer', 'Opening hours', 'Are you open on Sunday?');
    const button = await root.findByRole('button', { name: 'New messages' }, { timeout: 5000 });
    await expect(scroller.scrollTop).toBe(place);
    await expect(root.queryByRole('row', { name: /^Noor/ })).toBeNull();
    await userEvent.click(button);
    await waitFor(() => expect(root.getByRole('row', { name: /^Noor Newcomer/ })).toHaveFocus());
    await expect(scroller.scrollTop).toBe(0);
    row.scrollIntoView({ block: 'center' });
    await writes('Pat Newcomer', 'Parking', 'Is there parking nearby?');
    await root.findByRole('button', { name: 'New messages' }, { timeout: 5000 });
  },
};
/** The open person writes again while the owner reads an earlier message and has a reply half typed. */
export const NewMessageWhileReading: Story = {
  render: live(),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    await writes('Ada Example', 'Workshop dates', Array.from({ length: 30 }, (_, i) => `Question ${i + 1}: does this work for you?`).join('\n'));
    await openRow(canvasElement, /^Ada Example/);
    const timeline = root.getByRole('region', { name: 'Messages' });
    await userEvent.type(root.getByLabelText('Your reply to Ada'), 'Hi Ada, the morning');
    timeline.scrollTop = 40;
    await writes('Ada Example', 'Workshop dates', 'One more: can I bring a friend?');
    const news = await within(timeline).findByRole('button', { name: 'New messages' }, { timeout: 5000 });
    await expect(timeline.scrollTop).toBe(40);
    await expect(root.getByLabelText('Your reply to Ada')).toHaveValue('Hi Ada, the morning');
    // It floats clear of every message's trash button, however far the conversation is scrolled.
    const end = news.getBoundingClientRect().right;
    const trash = within(timeline).getAllByRole('button').filter((button) => button !== news);
    await expect(trash.length).toBeGreaterThan(0);
    for (const button of trash) await expect(button.getBoundingClientRect().left).toBeGreaterThanOrEqual(end);
    // Also when a long time no longer fits beside the name. A name as wide as the message wraps it at any time of day.
    for (const name of timeline.querySelectorAll<HTMLElement>('.msgr-said__top > strong')) name.style.flexBasis = '100%';
    for (const button of trash) await expect(button.getBoundingClientRect().left).toBeGreaterThanOrEqual(end);
  },
};
const signIn: { now: 'allowed' | 'signed-out' | 'forbidden' } = { now: 'allowed' };
/** The sign-in ends while a reply is half typed: a notice says so and nothing else moves. */
export const SignedOut: Story = {
  render: fullWidth({ refreshSeconds: 0.5, signInHref: '#sign-in', sample: { signIn: () => signIn.now } }),
  play: async ({ canvasElement }) => {
    signIn.now = 'allowed';
    const root = within(canvasElement);
    await openRow(canvasElement, /^Ada Example/);
    await userEvent.type(root.getByLabelText('Your reply to Ada'), 'Hi Ada, the morning');
    signIn.now = 'signed-out';
    await expect(await root.findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent('You’re signed out.');
    await expect(root.getByRole('link', { name: 'Sign in (new tab)' })).toBeVisible();
    await expect(root.getByLabelText('Your reply to Ada')).toHaveValue('Hi Ada, the morning');
  },
};
/** Without a sign-in page to link to, the page can be reloaded. */
export const SignedOutWithoutPage: Story = {
  render: fullWidth({ refreshSeconds: 0.5, sample: { signIn: () => signIn.now } }),
  play: async ({ canvasElement }) => {
    signIn.now = 'allowed';
    await openRow(canvasElement, /^Ada Example/);
    signIn.now = 'signed-out';
    await expect(await within(canvasElement).findByRole('button', { name: 'Reload page' }, { timeout: 5000 })).toBeVisible();
  },
};
/** Signed in, but this account may not read the messages: other words, because signing in again as the same person won't help. */
export const RefusedAccount: Story = {
  render: fullWidth({ refreshSeconds: 0.5, signInHref: '#sign-in', sample: { signIn: () => signIn.now } }),
  play: async ({ canvasElement }) => {
    signIn.now = 'allowed';
    await openRow(canvasElement, /^Ada Example/);
    signIn.now = 'forbidden';
    await expect(await within(canvasElement).findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent('This account can’t read these messages.');
  },
};
/** Reloading asks first when a reply would be lost. */
export const SignedOutReload: Story = {
  render: fullWidth({ refreshSeconds: 0.5, sample: { signIn: () => signIn.now } }),
  play: async (context) => {
    signIn.now = 'allowed';
    const root = within(context.canvasElement);
    await openRow(context.canvasElement, /^Ada Example/);
    await userEvent.type(root.getByLabelText('Your reply to Ada'), 'Hi Ada, the morning');
    signIn.now = 'signed-out';
    await userEvent.click(await root.findByRole('button', { name: 'Reload page' }, { timeout: 5000 }));
    await expect(root.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  },
};
const press = async (root: HTMLElement, name: string | RegExp) => userEvent.click(await within(root).findByRole('button', { name }));

/** A template with a detail nobody knows: it is asked for, and the exact email is shown before Send works. */
export const SendTemplate: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    await openRow(canvasElement, /^Ada Example/);
    await press(canvasElement, 'Template');
    await userEvent.selectOptions(await root.findByRole('combobox', { name: 'Template' }), 'Book a visit');
    await expect(root.getByRole('button', { name: 'Send' })).toHaveAttribute('aria-disabled', 'true');
    await userEvent.type(await root.findByRole('textbox', { name: /Visit day/ }), 'Thursday at ten');
    await waitFor(() => expect(root.getByRole('button', { name: 'Send' })).not.toHaveAttribute('aria-disabled', 'true'));
    await expect(root.getByTitle('Preview')).toHaveAttribute('sandbox', '');
  },
};
/** With `replyTabs`: what is typed as a note stays in its own tab, away from the reply. */
export const ReplyTabs: Story = {
  render: fullWidth({ replyTabs: true }),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    await openRow(canvasElement, /^Ada Example/);
    await userEvent.click(await root.findByRole('tab', { name: 'Private note' }));
    await userEvent.type(root.getByRole('textbox', { name: 'Private note' }), 'Prefers mornings');
    await userEvent.click(root.getByRole('tab', { name: 'Reply' }));
    await expect(root.getByRole('textbox', { name: /Your reply/ })).toHaveValue('');
  },
};
export const ReplyTabsNote: Story = {
  render: fullWidth({ replyTabs: true }),
  play: async ({ canvasElement }) => {
    await openRow(canvasElement, /^Ada Example/);
    await userEvent.click(await within(canvasElement).findByRole('tab', { name: 'Private note' }));
  },
};
/** The template takes the pane, and the tabs stay in view to go back. */
export const ReplyTabsTemplate: Story = {
  render: fullWidth({ replyTabs: true }),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    await openRow(canvasElement, /^Ada Example/);
    await userEvent.click(await root.findByRole('tab', { name: 'Send a template' }));
    await userEvent.selectOptions(await root.findByRole('combobox', { name: 'Template' }), 'Book a visit');
    await root.findByTitle('Preview');
    await expect(root.getByRole('tab', { name: 'Reply' })).toBeVisible();
  },
};
/** With `phoneIcons`: below 720px the lists, statuses, tabs and Send are icons, and keep their names. */
export const PhoneIcons: Story = {
  render: fullWidth({ replyTabs: true, phoneIcons: true }),
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByRole('button', { name: /^Needs reply/ })).toBeVisible();
  },
};
export const PhoneIconsReply: Story = {
  render: fullWidth({ replyTabs: true, phoneIcons: true }),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    await openRow(canvasElement, /^Ada Example/);
    await expect(await root.findByRole('tab', { name: 'Private note' })).toBeVisible();
    await expect(root.getByRole('button', { name: 'Send' })).toBeVisible();
  },
};
/** One press shows the acknowledgment; Send sends it, and the conversation still needs a reply. */
export const QuickReply: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    await openRow(canvasElement, /^Grace Sample/);
    await press(canvasElement, 'Got it');
    await within(canvasElement).findByTitle('Preview');
  },
};
export const Trash: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('row', { name: /^Ada Example/ });
    await press(canvasElement, /^Trash/);
    await openRow(canvasElement, /^Kai Sampleton/);
    await within(canvasElement).findByRole('button', { name: 'Restore' });
  },
};
/** Moving someone to the trash can be undone from the same place. */
export const MovedToTrash: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    await openRow(canvasElement, /^Grace Sample/);
    await press(canvasElement, 'Move to trash');
    await expect(await within(canvasElement).findByRole('button', { name: 'Undo' })).toHaveFocus();
  },
};
/** One message goes, the rest stays: the reply and the note are still there, and so is Undo. */
export const MessageToTrash: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    await openRow(canvasElement, /^Ada Example/);
    await userEvent.click(root.getAllByRole('button', { name: 'Move message to trash' })[1]!);
    await waitFor(() => expect(root.getByRole('button', { name: 'Undo' })).toHaveFocus());
    await waitFor(() => expect(root.getAllByRole('button', { name: 'Move message to trash' })).toHaveLength(1));
    await expect(root.getByText('Hi Ada, yes, there are four places left. Morning or afternoon?')).toBeInTheDocument();
    await expect(root.getByRole('combobox', { name: 'Status' })).toHaveValue('replied');
    await expect(root.getByText(/^Replied · Message deleted/)).toBeInTheDocument();
  },
};
export const MessageNotMoved: Story = {
  render: fullWidth({ sample: { intercept: (_method, path) => (path.includes('/messages/') ? failure('Something went wrong. Please try again.') : undefined) } }),
  play: async ({ canvasElement }) => {
    await openRow(canvasElement, /^Omar Testcase/);
    await press(canvasElement, 'Move message to trash');
    await within(canvasElement).findByRole('alert');
  },
};
/** Several messages of one person in the trash: each can be restored by itself. */
export const MessagesInTrash: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    await openRow(canvasElement, /^Ada Example/);
    await press(canvasElement, 'Move to trash');
    await press(canvasElement, /^Trash/);
    await openRow(canvasElement, /^Ada Example/);
    await expect(await within(canvasElement).findAllByRole('button', { name: 'Restore message' })).toHaveLength(2);
  },
};
/** The email inside the editor's frame, once it has loaded. */
const editor = (root: HTMLElement) => waitFor(() => {
  const email = within(root).getByTitle<HTMLIFrameElement>('Email').contentDocument?.querySelector<HTMLElement>('[contenteditable=true]');
  if (!email) throw new Error('The email has not loaded yet.');
  return email;
});
/** The email is edited where it is read; its code is never shown. */
export const EditTemplate: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    await press(canvasElement, 'Templates');
    await userEvent.click(await within(canvasElement).findByRole('row', { name: /^Price list/ }));
    const email = await editor(canvasElement);
    await expect(email.querySelector('[data-msgr-detail]')).toHaveTextContent('First name');
  },
};
/** A new template is already in the company look. */
export const NewTemplate: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    await press(canvasElement, 'Templates');
    await waitFor(() => expect(within(canvasElement).getByRole('button', { name: 'New template' })).not.toHaveAttribute('aria-disabled', 'true'));
    await press(canvasElement, 'New template');
    const email = await editor(canvasElement);
    await expect(email.ownerDocument.body).toHaveTextContent('Example Studio');
    await userEvent.selectOptions(within(canvasElement).getByRole('combobox', { name: 'Add a detail' }), 'topic');
    await press(canvasElement, 'Insert');
    await expect(email).toHaveTextContent('Hi First name,Topic');
    // An invisible character holds the place for the cursor behind a detail that ends the text.
    await expect(email.querySelector('[data-msgr-detail=topic]')?.nextSibling?.textContent).toBe('\ufeff');
  },
};
/** The finished email, filled in for a made-up person, before it is saved. */
export const PreviewTemplate: Story = {
  render: fullWidth(),
  play: async (context) => {
    await NewTemplate.play!(context);
    await waitFor(() => expect(within(context.canvasElement).getByRole('button', { name: 'Preview' })).toBeVisible());
    await press(context.canvasElement, 'Preview');
    await expect(await within(context.canvasElement).findByTitle('Preview')).toBeVisible();
    await expect(within(context.canvasElement).getByRole('button', { name: 'Back to editing' })).toBeVisible();
  },
};
/** A site without a company look: the words have room, and a line says why nothing is around them. */
export const PreviewWithoutLook: Story = {
  render: fullWidth({ sample: { look: { name: 'Example Studio', design: '{{message}}' } } }),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(within(canvasElement).getByRole('button', { name: 'Templates' })).toBeVisible());
    await press(canvasElement, 'Templates');
    await waitFor(() => expect(within(canvasElement).getByRole('button', { name: 'New template' })).not.toHaveAttribute('aria-disabled', 'true'));
    await press(canvasElement, 'New template');
    await editor(canvasElement);
    await press(canvasElement, 'Preview');
    await expect(await within(canvasElement).findByTitle('Preview')).toBeVisible();
    await expect(within(canvasElement).getByText('No company look is connected, so only the words show.')).toBeVisible();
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

/** Labels from the owner's mailbox: on the rows, on the conversation, and every one of them to choose from. */
export const Labels: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    await openRow(canvasElement, /^Grace Sample/);
    const screen = within(canvasElement);
    await userEvent.click(screen.getByRole('button', { name: 'Labels' }));
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Quotes' }));
    const onIt = (name: string) => waitFor(() => expect(canvasElement.querySelector('.msgr-labels')).toHaveTextContent(name));
    await onIt('Quotes');
    await userEvent.type(screen.getByRole('textbox', { name: 'Find or add a label' }), 'Website');
    await userEvent.click(await screen.findByRole('button', { name: 'Create “Website”' }));
    await onIt('Website');
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Website' })).toBeChecked());
  },
};
/** The mailbox didn't answer: nothing shows as done, and Try again does the same again. */
export const LabelNotChanged: Story = {
  render: fullWidth({ sample: { intercept: (_method, path) => (path.endsWith('/labels') ? failure('The label wasn’t changed. Please try again.', 502) : undefined) } }),
  play: async ({ canvasElement }) => {
    await openRow(canvasElement, /^Grace Sample/);
    const screen = within(canvasElement);
    await userEvent.click(screen.getByRole('button', { name: 'Labels' }));
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Quotes' }));
    await expect(await screen.findByRole('alert')).toHaveTextContent('The label wasn’t changed. Please try again.');
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Quotes' })).not.toBeChecked());
  },
};
export const FilteredByLabel: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement);
    await screen.findByRole('row', { name: /^Ada Example/ });
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
    await userEvent.selectOptions(screen.getByLabelText('Labels'), 'Invoices');
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(1));
    await screen.findByRole('row', { name: /^Sam Sample/ });
  },
};

const tick = (root: HTMLElement, name: RegExp) => userEvent.click(within(within(root).getByRole('row', { name })).getByRole('checkbox'));
/** The line above the rows. It is announced too, so its words are on the page twice. */
const notice = (root: HTMLElement) => waitFor(() => { const line = root.querySelector<HTMLElement>('.msgr-notice'); expect(line).toBeVisible(); return line!; });
/** Several at once: the bar says how many, and what can be done with them. */
export const SeveralSelected: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    await root.findByRole('row', { name: /^Ada Example/ });
    for (const name of [/^Grace Sample/, /^Omar Testcase/, /^Mei Fictional/]) await tick(canvasElement, name);
    await expect(root.getByText('3 selected')).toBeVisible();
    await expect(root.getAllByRole('row', { selected: true })).toHaveLength(3);
  },
};
export const SeveralClosed: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    await root.findByRole('row', { name: /^Ada Example/ });
    for (const name of [/^Grace Sample/, /^Omar Testcase/]) await tick(canvasElement, name);
    await userEvent.click(root.getByRole('button', { name: 'Close' }));
    await expect(await notice(canvasElement)).toHaveTextContent('2 closed.');
    await waitFor(() => expect(root.getByRole('button', { name: 'Undo' })).toHaveFocus());
  },
};
/** One of three could not be changed: it is named and stays selected, and Undo is for the other two. */
export const SomeNotChanged: Story = {
  render: fullWidth({ sample: { intercept: (_method, path) => (path.endsWith('/batch') ? Response.json({ done: ['email:grace@example.com', 'email:mei@example.com'], failed: [{ key: 'email:omar@example.com', error: 'Something went wrong. Please try again.' }], undo: [{ key: 'email:grace@example.com', at: '2026-01-05T09:00:00.000Z' }] }) : undefined) } }),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    await root.findByRole('row', { name: /^Ada Example/ });
    for (const name of [/^Grace Sample/, /^Omar Testcase/, /^Mei Fictional/]) await tick(canvasElement, name);
    await userEvent.click(root.getByRole('button', { name: 'Close' }));
    await expect(await notice(canvasElement)).toHaveTextContent(/^2 closed\. Not changed: Omar Testcase\./);
    await expect(root.getByText('1 selected')).toBeVisible();
  },
};
/** Labels for several: a dash marks one that only some of them have, and nothing is saved before Apply. */
export const LabelsForSeveral: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    await root.findByRole('row', { name: /^Ada Example/ });
    for (const name of [/^Grace Sample/, /^Omar Testcase/]) await tick(canvasElement, name);
    await userEvent.click(root.getByRole('button', { name: 'Labels' }));
    await expect(await root.findByRole('checkbox', { name: 'Quotes' })).toBePartiallyChecked();
    await userEvent.click(root.getByRole('checkbox', { name: 'Suppliers' }));
    await expect(root.getByRole('button', { name: 'Apply' })).toBeVisible();
  },
};
/** Every shortcut, with the switch that turns them off. */
export const Shortcuts: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    await root.findByRole('row', { name: /^Ada Example/ });
    await userEvent.click(root.getByRole('button', { name: 'Keyboard shortcuts' }));
    await expect(await root.findByRole('checkbox', { name: 'Use keyboard shortcuts' })).toBeChecked();
    await expect(root.getByRole('region', { name: 'Keyboard shortcuts' })).toHaveFocus();
  },
};
/** Through the inbox by keyboard: J to the next one, # to the trash, and on from the row after it. */
export const ByKeyboard: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    await root.findByRole('row', { name: /^Ada Example/ });
    await userEvent.keyboard('jj');
    await expect(root.getByRole('row', { name: /^Grace Sample/ })).toHaveFocus();
    await userEvent.keyboard('#');
    await waitFor(() => expect(root.getByRole('row', { name: /^Lin Placeholder/ })).toHaveFocus());
    await expect(root.queryByRole('row', { name: /^Grace Sample/ })).toBeNull();
    await expect(await notice(canvasElement)).toHaveTextContent('1 moved to trash.');
  },
};
/** Writes a new email, up to the check. */
const writeNew = async (root: HTMLElement, to = 'noor@example.com') => {
  const page = within(root);
  await userEvent.click(await page.findByRole('button', { name: 'New email' }));
  await userEvent.type(page.getByLabelText('To'), to);
  await userEvent.type(page.getByLabelText('Subject'), 'Your visit');
  await userEvent.type(page.getByLabelText('Message'), 'Hi Noor,\n\nThank you for your call. Shall we meet at the workshop on Monday at ten?');
};
const checkNew = async (root: HTMLElement) => {
  await userEvent.click(within(root).getByRole('button', { name: 'Preview' }));
  await waitFor(() => expect(within(root).getByRole('button', { name: 'Send' })).not.toHaveAttribute('aria-disabled', 'true'));
};
/** A first email to someone who never wrote: one address, a subject and the words, or a template. */
export const NewEmail: Story = { render: fullWidth(), play: ({ canvasElement }) => writeNew(canvasElement) };
/** What is missing is said at each field, and nothing is sent. */
export const NewEmailIncomplete: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    await userEvent.click(await root.findByRole('button', { name: 'New email' }));
    await userEvent.type(root.getByLabelText('To'), 'noor@example.com, eve@example.com');
    await userEvent.click(root.getByRole('button', { name: 'Preview' }));
    await expect(await root.findByText('Enter one email address.')).toBeVisible();
  },
};
/** The exact email, before it is sent. This person is in the list already, so it says which conversation it joins. */
export const NewEmailChecked: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    await writeNew(canvasElement, 'grace@example.com');
    await checkNew(canvasElement);
    await expect(within(canvasElement).getByText('Joins your conversation with Grace Sample.')).toBeVisible();
  },
};
/** Sent: it is a conversation in the list, marked Replied, and open. */
export const NewEmailSent: Story = {
  render: fullWidth(),
  play: async ({ canvasElement }) => {
    const root = within(canvasElement);
    await writeNew(canvasElement);
    await checkNew(canvasElement);
    await userEvent.click(root.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(root.getByRole('heading', { name: 'Your visit' })).toHaveFocus());
    await expect(root.getByRole('combobox', { name: 'Status' })).toHaveValue('replied');
  },
};
export const NewEmailNotSent: Story = {
  render: fullWidth({ sample: { intercept: (_method, path) => (path.endsWith('/emails') ? failure('The email wasn’t sent. Please try again.', 502) : undefined) } }),
  play: async ({ canvasElement }) => {
    await writeNew(canvasElement);
    await checkNew(canvasElement);
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Send' }));
    await within(canvasElement).findByRole('alert');
  },
};
