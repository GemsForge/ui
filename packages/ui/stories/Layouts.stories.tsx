import type { ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { AppShell, AppShellActions, AuthLayout, Button, Card, DashboardLayout, FirstRunLayout, FocusLayout, ListDetailLayout, PrismMark, SettingsLayout, type AppShellNavGroup, type AppShellNavItem } from '../src/index.js';
import { SettingsForm, SignInForm } from '../src/forms/index.js';
import contract from '../contracts/AppShell.contract.json';
import settingsContract from '../contracts/SettingsLayout.contract.json';

// Whole screens; resize the canvas (or use the viewport toolbar) to see the phone layout below 900px.
// AppShell's contract states, and the story that shows each: `current` is the highlighted nav item in every
// story; `disabled` doesn't apply (the shell has no disabled state; its links and buttons do). The sections
// variant (#130) shows `menu-open` (the drawer, below 900px) and `full-screen`. SettingsLayout's states (#186) are
// all in Settings: `current` is the Profile section; hover and focus show in use; its links are never disabled.
const meta = {
  title: 'Layouts',
  parameters: {
    layout: 'fullscreen',
    contract: { name: contract.name, states: { current: 'Dashboard', disabled: 'not applicable', 'menu-open': 'ManySectionsMenuOpen', 'full-screen': 'ManySectionsFullScreen' } },
    settingsContract: { name: settingsContract.name, states: { current: 'Settings', hover: 'Settings', 'focus-visible': 'Settings', disabled: 'not applicable' } },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const icon = (d: string) => <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6"><path d={d} /></svg>;
const nav = (current: string): AppShellNavItem[] => [
  { href: '#home', label: 'Home', icon: icon('M3 9l7-6 7 6v8H3z'), current: current === 'home' },
  { href: '#entries', label: 'Entries', icon: icon('M4 5h12M4 10h12M4 15h8'), current: current === 'entries' },
  { href: '#settings', label: 'Settings', icon: icon('M10 6a4 4 0 100 8 4 4 0 000-8z'), current: current === 'settings' },
];
const brand = <a href="#home" className="gf-cluster" style={{ color: 'inherit', textDecoration: 'none', minHeight: 44 }}><PrismMark size={20} />Logbook</a>;
const shell = (current: string, children: ReactNode) => <AppShell brand={brand} actions={<Button variant="ghost">Account</Button>} nav={nav(current)}>{children}</AppShell>;
const entries = ['Morning pages', 'Client call notes', 'Weekly review'];
const list = <ul className="gf-nav" style={{ flexDirection: 'column' }}>{entries.map((e, i) => <li key={e}><a className="gf-nav-link" href="#e" aria-current={i === 1 ? 'page' : undefined}>{e}</a></li>)}</ul>;

export const Dashboard: Story = {
  render: () => shell('home',
    <DashboardLayout title="Good morning" lead="Your week at a glance." actions={<Button>New entry</Button>}
      metrics={<><Card title="12 entries" variant="quiet" /><Card title="5-day streak" variant="quiet" /><Card title="3 drafts" variant="quiet" /></>}>
      <Card title="Recent"><ul>{entries.map((e) => <li key={e}>{e}</li>)}</ul></Card>
    </DashboardLayout>),
};
export const Focus: Story = {
  render: () => shell('entries',
    <FocusLayout title="Client call notes" lead="Edited this morning." actions={<Button variant="outline">Share</Button>} railLabel="About this entry"
      rail={<><Card title="Tags" variant="quiet"><p>Work, Clients</p></Card><Card title="Linked entries" variant="quiet"><p>Weekly review</p></Card></>}>
      <Card title="Notes" variant="raised"><p>Follow up on the budget by Friday. Send the revised scope after the call.</p></Card>
    </FocusLayout>),
};
// The app size (#289): compact type, spacing and controls. From 900px the page stays still and main scrolls.
export const AppSize: Story = {
  globals: { size: 'app' },
  render: () => shell('entries',
    <FocusLayout title="Client call notes" lead="Edited this morning." actions={<Button variant="outline">Share</Button>} railLabel="About this entry"
      rail={<><Card title="Tags" variant="quiet"><p>Work, Clients</p></Card><Card title="Linked entries" variant="quiet"><p>Weekly review</p></Card></>}>
      <div className="gf-stack">{Array.from({ length: 12 }, (_, i) => <Card key={i} title={`Note ${i + 1}`}><p>Follow up on the budget by Friday. Send the revised scope after the call.</p><Button variant="outline">Open note {i + 1}</Button></Card>)}</div>
    </FocusLayout>),
};
export const ListAndDetail: Story = {
  render: () => shell('entries', <ListDetailLayout title="Entries" list={list} detail={<Card title="Client call notes"><p>Follow up on the budget by Friday.</p></Card>} />),
};
export const DetailOnPhone: Story = {
  globals: { viewport: { value: 'mobile2' } },
  render: () => shell('entries', <ListDetailLayout title="Entries" showDetail back={<Button variant="ghost" href="#list">Back to entries</Button>} list={list} detail={<Card title="Client call notes"><p>Follow up on the budget by Friday.</p></Card>} />),
};
export const Settings: Story = {
  render: () => shell('settings',
    <SettingsLayout title="Settings" sections={[{ href: '#profile', label: 'Profile', current: true }, { href: '#security', label: 'Security' }]}>
      <Card title="Profile"><SettingsForm onSubmit={() => {}} defaultValues={{ name: 'Alex Sample', email: 'alex@example.com' }} /></Card>
    </SettingsLayout>),
};
export const Auth: Story = {
  render: () => <AuthLayout brand={brand} title="Sign in" lead="Welcome back." footer={<a href="#privacy">Privacy</a>}><SignInForm onSubmit={() => {}} /></AuthLayout>,
};
export const FirstRun: Story = {
  render: () => (
    <FirstRunLayout brand={brand} title="Name your workspace" lead="You can change this later." steps={['Account', 'Workspace', 'Invite', 'Done']} current={1}
      actions={<><Button variant="ghost">Back</Button><Button>Continue</Button></>}>
      <p>Most people use their team or company name.</p>
    </FirstRunLayout>
  ),
};

// Sections variant (GemsForge/ui#130): twelve destinations under headings, a page's own actions in the sticky top
// bar through AppShellActions, and a full-screen toggle. Below 900px the navigation is a Menu drawer (owner
// decision, 23 Dec 2026). Synthetic content.
const sectionNav = (current: string): AppShellNavGroup[] => [
  { label: 'Content', items: ['Pages', 'Posts', 'Media', 'Comments'].map((l) => ({ href: `#${l.toLowerCase()}`, label: l, current: l === current })) },
  { label: 'People', items: ['Clients', 'Leads', 'Team', 'Inbox'].map((l) => ({ href: `#${l.toLowerCase()}`, label: l, current: l === current })) },
  { label: 'Settings', items: ['Brand', 'Billing', 'Domains', 'Exports'].map((l) => ({ href: `#${l.toLowerCase()}`, label: l, current: l === current })) },
];
const studioBrand = <a href="#pages" className="gf-cluster" style={{ color: 'inherit', textDecoration: 'none', minHeight: 44 }}><PrismMark size={20} />Studio</a>;
const pages = ['Home', 'About', 'Services', 'Pricing', 'Contact', 'Careers', 'Blog index', 'Privacy'];
function PagesScreen() {
  return (
    <DashboardLayout title="Pages" lead="Eight pages, two drafts.">
      <AppShellActions>
        <Button variant="outline">History</Button>
        <Button>Publish</Button>
      </AppShellActions>
      {pages.map((p) => <Card key={p} title={p} variant="quiet"><p>Last edited this week.</p></Card>)}
    </DashboardLayout>
  );
}
const sectionsShell = (props: { defaultFullScreen?: boolean } = {}) => (
  <AppShell brand={studioBrand} nav={sectionNav('Pages')} fullScreenToggle {...props}><PagesScreen /></AppShell>
);

/** Full screen hides the navigation by button and brings it back with Esc; the page actions stay in the top bar. */
export const ManySections: Story = {
  render: () => sectionsShell(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Publish' })).toBeInTheDocument());
    const toggle = canvas.getByRole('button', { name: 'Full screen' });
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas.queryByRole('navigation', { name: 'Main' })).toBeNull();
    await userEvent.keyboard('{Escape}');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(canvasElement.querySelector('nav')).not.toHaveAttribute('hidden'); // a closed drawer below 900px
  },
};
/** Below 900px: Menu opens the drawer and focus moves to its close button. From 900px the sidebar shows instead. */
export const ManySectionsMenuOpen: Story = {
  globals: { viewport: { value: 'mobile2' } },
  render: () => sectionsShell(),
  play: async ({ canvasElement }) => {
    const menu = canvasElement.querySelector<HTMLButtonElement>('.gf-shell__menu')!;
    if (getComputedStyle(menu).display === 'none') return; // 900px and wider: no drawer
    await userEvent.click(menu);
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => expect(within(canvasElement).getByRole('button', { name: 'Close menu' })).toHaveFocus());
  },
};
export const ManySectionsFullScreen: Story = {
  render: () => sectionsShell({ defaultFullScreen: true }),
};
