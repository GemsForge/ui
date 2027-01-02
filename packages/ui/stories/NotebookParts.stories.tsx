// Project notebook parts (GemsForge/ui#149): StatusTable, SlotTree and Term, one story each with its
// contract matrix, and ProjectNotebook: a whole notebook page built only from library parts. Synthetic data
// only (notebookSample.ts).
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import slotTree from '../contracts/SlotTree.contract.json';
import statusTable from '../contracts/StatusTable.contract.json';
import term from '../contracts/Term.contract.json';
import { BannerHeader, SectionHeading, SlotTree, StatTile, StatusCard, StatusPill, StatusTable, Term } from '../src/index.js';
import type { StatusTone } from '../src/index.js';
import { slotBranches, slotColumns, slotGroups, slotWords } from './notebookSample.js';
import { Matrix, ThemeGrid } from './Matrix.js';

const meta = { title: 'Dashboard/Notebook parts', parameters: { layout: 'fullscreen' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const text = 'it only shows text and definitions; nothing in it can be turned off';
const pad = (children: ReactNode) => <div className="gf-wrap gf-stack" style={{ paddingBlock: 24 }}>{children}</div>;
const flat = slotGroups.flatMap((g) => g.rows);
const toned = (tone: StatusTone) => flat.map((r) => ({ ...r, tone }));

const matrices: Record<string, ReactNode> = {
  Term: (
    <Matrix
      contract={term}
      propNames={{ variants: null, tones: null }}
      render={(p) => (
        <p>
          Each project has a <Term definition="A part of the project that needs one choice, such as hosting or fonts." example="Search: built-in index" {...p}>slot</Term> for every decision.
        </p>
      )}
      states={{ 'no example': { example: undefined } }}
      notApplicable={{ open: 'shown by hovering, focusing or tapping the word', flipped: 'shown when the word is near the bottom of the window', disabled: 'a definition is never turned off' }}
    />
  ),
  StatusTable: (
    <Matrix
      contract={statusTable}
      propNames={{ variants: null, tones: null }}
      render={(p) => <StatusTable caption="Slots" rowHeader="Slot" columns={slotColumns} rows={flat} toneWords={slotWords} showKey {...p} />}
      states={{
        grouped: { groups: slotGroups, rows: undefined, rowWords: 'hidden', countWord: 'slots' },
        'every tone': { rows: [...toned('ok').slice(0, 1), ...toned('watch').slice(0, 1), ...toned('broken').slice(0, 1), ...toned('neutral').slice(0, 1)] },
        empty: { rows: [], empty: 'No slots yet.' },
        done: { rows: flat.slice(0, 2).map((r, i) => (i ? r : { ...r, done: true, word: 'Finished' })) },
      }}
      notApplicable={{ disabled: text, scrolling: 'shown on a narrow screen: the table scrolls inside its own box' }}
    />
  ),
  SlotTree: (
    <Matrix
      contract={slotTree}
      propNames={{ variants: null, tones: null, sizes: 'density' }}
      render={(p) => <SlotTree root="Recipe site" label="Recipe site slots" branches={slotBranches} {...p} />}
      states={{ 'two branches': { branches: slotBranches.slice(0, 2) }, empty: { branches: [] } }}
      notApplicable={{ disabled: text, narrow: 'shown on a phone: the branches stack under the root' }}
    />
  ),
};

const one = (name: string): Story => ({ render: () => pad(matrices[name]) });
export const Terms = one('Term');
export const StatusTables = one('StatusTable');
export const SlotTrees = one('SlotTree');

const all = (
  <div className="gf-stack">
    {Object.entries(matrices).map(([name, matrix]) => (
      <section key={name} className="gf-stack" aria-label={name}>
        <h2>{name}</h2>
        {matrix}
      </section>
    ))}
  </div>
);
export const AllOptions: Story = { render: () => pad(all) };
export const AllThemes: Story = { render: () => pad(<ThemeGrid>{all}</ThemeGrid>) };

/** A whole project notebook from library parts only: tiles, the slot tree, waiting-on-you cards, the slot table. */
export const ProjectNotebook: Story = {
  render: () => (
    <div>
      <BannerHeader variant="featured" titleLevel={1} title="Recipe site" lead="9 slots: 4 chosen, 2 open, 1 blocked, 2 proposed." kicker="Sample project notebook">
        <div className="gf-stat-grid">
          <StatTile value={4} label="Chosen" icon="check" tone="ok" />
          <StatTile value={2} label="Open" icon="eye" tone="watch" />
          <StatTile value={1} label="Blocked" icon="unlink" tone="broken" />
          <StatTile value={2} label="Proposed" icon="idea" />
        </div>
      </BannerHeader>
      <main className="gf-wrap gf-stack" style={{ paddingBlock: 32, gap: 40 }}>
        <section className="gf-stack" aria-labelledby="nb-map">
          <SectionHeading id="nb-map" icon="map" title="What the project is made of" sub="Every slot and what's chosen. Focus or tap a slot to see it." />
          <SlotTree root="Recipe site" label="Recipe site slots" branches={slotBranches} />
        </section>
        <section className="gf-stack" aria-labelledby="nb-you">
          <SectionHeading id="nb-you" icon="user" title="Waiting on you" sub="Two choices only you can make." />
          <div className="gf-grid">
            <StatusCard title="Pick a search option" icon="q" tone="watch" pill="Open" who={{ tone: 'you', text: 'choose by Friday' }}>Built-in index or a hosted service. Both fit the budget.</StatusCard>
            <StatusCard title="Buy the heading font licence" icon="alert" tone="broken" pill="Blocked" facts={[{ value: 1, label: 'Licence', status: 'broken' }, { value: 3, label: 'Pages wait' }]} who={{ tone: 'you', text: 'approve the cost' }}>The site can't use the font on the web until it's licensed.</StatusCard>
          </div>
        </section>
        <section className="gf-stack" aria-labelledby="nb-table">
          <SectionHeading id="nb-table" icon="chart" title="Slots side by side" sub="Grouped by branch. Amber is open, red is blocked, plain is proposed." />
          <StatusTable caption="Recipe site slots by branch" captionHidden rowHeader="Slot" columns={slotColumns} groups={slotGroups} toneWords={slotWords} rowWords="hidden" countWord="slots" showKey />
        </section>
      </main>
    </div>
  ),
};

/** The compact size next to the default: the same parts with density="compact" (or .gf-compact on a container). */
const sizeSet = (density: 'default' | 'compact') => (
  <section className="gf-stack" aria-label={density === 'compact' ? 'Compact size' : 'Default size'}>
    <h2>{density === 'compact' ? 'Compact' : 'Default'}</h2>
    <div className="gf-stat-grid">
      <StatTile value={4} label="Chosen" icon="check" tone="ok" density={density} />
      <StatTile value={2} label="Open" icon="eye" tone="watch" density={density} />
    </div>
    <SlotTree root="Recipe site" label={`Recipe site slots, ${density} size`} branches={slotBranches} density={density} />
    <StatusCard title="Pick a search option" icon="q" tone="watch" pill="Open" density={density}>Built-in index or a hosted service.</StatusCard>
    <p>
      <StatusPill status="ok" label="Chosen" density={density} /> A <Term definition="A part of the project that needs one choice." density={density}>slot</Term> is one choice.
    </p>
    <StatusTable caption={`Slots, ${density} size`} captionHidden rowHeader="Slot" columns={slotColumns} groups={slotGroups.slice(0, 1)} toneWords={slotWords} rowWords="hidden" countWord="slots" density={density} />
  </section>
);
export const CompactSize: Story = {
  render: () => pad(
    <div className="gf-grid" style={{ alignItems: 'start' }}>
      {sizeSet('default')}
      {sizeSet('compact')}
    </div>,
  ),
};
