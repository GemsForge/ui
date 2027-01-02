import type { ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { AppShell, BannerHeader, Button, Card, ListDetailLayout, Tag, type AppShellNavItem } from '../../../src/index.js';
import { phone, wireframe } from '../../wireframes.js';

// The starting point for a new wireframe (GemsForge/ui#62). Copy this file and WireframeStarter.screen.json,
// rename both, and replace the placeholder content. docs/wireframes.md has the steps. Synthetic content only.
// Storybook reads the title and tags straight from this object, so they stay literal here.
const meta = { title: 'Wireframes/WireframeStarter', tags: ['wireframe'], parameters: { layout: 'fullscreen' }, globals: wireframe } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const nav: AppShellNavItem[] = [
  { href: '#home', label: 'Home' },
  { href: '#items', label: 'Items', current: true },
  { href: '#settings', label: 'Settings' },
];
const brand = (
  <a href="#home" style={{ color: 'inherit', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', minHeight: 'var(--target-min)' }}>
    Product name
  </a>
);
const items = ['First item', 'Second item', 'Third item'];

function Screen({ list, detail, showDetail = false }: { list: ReactNode; detail: ReactNode; showDetail?: boolean }) {
  return (
    <AppShell
      brand={brand}
      actions={<Button variant="ghost">Account</Button>}
      nav={nav}
      banner={<BannerHeader variant="featured" kicker="Workspace" title="Items" titleLevel={1} lead="Everything in one list." actions={<Button variant="outline">New item</Button>} />}
    >
      <ListDetailLayout
        list={list}
        detail={detail}
        listLabel="All items"
        detailLabel="Chosen item"
        showDetail={showDetail}
        back={<Button variant="ghost">Back to items</Button>}
      />
    </AppShell>
  );
}

const itemList = (
  <Card title="All items" variant="quiet">
    <ul>
      {items.map((item, i) => (
        <li key={item}>
          {/* The chosen item is marked for screen readers (aria-current) and by sight (bold). */}
          <a href="#item" aria-current={i === 0 ? 'true' : undefined}>{i === 0 ? <strong>{item}</strong> : item}</a>
        </li>
      ))}
    </ul>
  </Card>
);
const itemDetail = (
  <Card title="First item" lead="What the item is, in one line.">
    <p><Tag>Status</Tag></p>
    <Button variant="outline">Edit</Button>
  </Card>
);

export const LoadingState: Story = {
  render: () => <Screen list={<Card title="All items" variant="quiet" aria-busy="true"><p>Loading items…</p></Card>} detail={itemDetail} />,
};
export const EmptyState: Story = {
  render: () => (
    <Screen
      list={<Card title="No items yet" variant="quiet"><p>Add your first item.</p><Button>New item</Button></Card>}
      detail={<Card title="Nothing chosen"><p>Choose an item to see it here.</p></Card>}
    />
  ),
};
export const ErrorState: Story = {
  render: () => (
    <Screen
      list={<Card title="Couldn't load items" variant="quiet"><p>Check your connection, then try again.</p><Button variant="outline">Try again</Button></Card>}
      detail={<Card title="Nothing chosen"><p>Choose an item to see it here.</p></Card>}
    />
  ),
};
export const SuccessState: Story = { render: () => <Screen list={itemList} detail={itemDetail} /> };
/** On a phone one pane shows at a time: here the chosen item, with Back to items above it. */
export const SuccessStateMobile: Story = { globals: phone, render: () => <Screen list={itemList} detail={itemDetail} showDetail /> };
