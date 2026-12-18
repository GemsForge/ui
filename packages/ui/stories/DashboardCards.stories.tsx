// Dashboard cards (GemsForge/ui#151): MeterCard, Recap, QACard (with QAGrid) and Lanes, one story each with
// its contract matrix, and WholeDashboard: a dashboard page built only from library parts. Synthetic data
// only (dashboardCardsSample.ts).
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import lanes from '../contracts/Lanes.contract.json';
import meterCard from '../contracts/MeterCard.contract.json';
import qaCard from '../contracts/QACard.contract.json';
import recap from '../contracts/Recap.contract.json';
import { BannerHeader, Lanes, MeterCard, QACard, QAGrid, Recap, SectionHeading } from '../src/index.js';
import { laneItems, qaItems, recapBlocked, recapDone, recapFollowUps } from './dashboardCardsSample.js';
import { Matrix, ThemeGrid } from './Matrix.js';

const meta = { title: 'Dashboard/Cards', parameters: { layout: 'fullscreen' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const text = 'it only shows text and links; nothing in it can be turned off';
const pad = (children: ReactNode) => <div className="gf-wrap gf-stack" style={{ paddingBlock: 24 }}>{children}</div>;

const matrices: Record<string, ReactNode> = {
  MeterCard: (
    <Matrix
      contract={meterCard}
      propNames={{ variants: null, tones: 'state' }}
      render={(p) => <MeterCard name="Agent seats" used={p.state === 'at' ? 5 : p.state === 'near' ? 4 : 2} total={5} state="ok" note="One seat frees up on Monday." {...p} />}
      states={{ near: { state: 'near', used: 4 }, at: { state: 'at', used: 5, note: undefined } }}
      notApplicable={{ disabled: 'a meter is never turned off' }}
    />
  ),
  Recap: (
    <Matrix
      contract={recap}
      propNames={{ variants: null, tones: null }}
      render={(p) => <Recap done={recapDone} blocked={recapBlocked} followUps={recapFollowUps} label="This week" {...p} />}
      states={{ empty: { done: [], blocked: [], followUps: [] } }}
      notApplicable={{ disabled: text }}
    />
  ),
  QACard: (
    <Matrix
      contract={qaCard}
      propNames={{ variants: null, tones: 'tone', sizes: 'density' }}
      render={(p) => <QACard n={2} question="Which search option do we use?" answer="Still open: built-in index or a hosted service." source="Search slot" href="https://example.com/recipes/notebook#search" {...p} />}
      states={{ 'no-link': { href: undefined } }}
      notApplicable={{ disabled: 'a question card is never turned off' }}
    />
  ),
  Lanes: (
    <Matrix
      contract={lanes}
      propNames={{ variants: null, tones: null }}
      render={(p) => <Lanes label="Changes in flight" items={laneItems} {...p} />}
      states={{ empty: { items: [] } }}
      notApplicable={{ disabled: text, narrow: 'shown on a phone: the steps wrap and the name sits above them' }}
    />
  ),
};

const one = (name: string): Story => ({ render: () => pad(matrices[name]) });
export const MeterCards = one('MeterCard');
export const Recaps = one('Recap');
export const QACards = one('QACard');
export const LaneRows = one('Lanes');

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

const page = (density: 'default' | 'compact') => (
  <div className={density === 'compact' ? 'gf-compact' : undefined}>
    <BannerHeader variant="featured" titleLevel={1} title="Recipe site" lead="The week of 14 Dec 2026: 3 done, 1 blocked, 2 follow-ups." kicker="Sample dashboard" />
    <main className="gf-wrap gf-stack" style={{ paddingBlock: 32, gap: 40 }}>
      <section className="gf-stack" aria-labelledby={`dc-limits-${density}`}>
        <SectionHeading id={`dc-limits-${density}`} icon="chart" title="Limits" sub="How full each plan is." />
        <div className="gf-grid">
          <MeterCard name="Agent seats" used={3} total={5} state="ok" />
          <MeterCard name="Preview links" used={9} total={10} state="near" note="Close an old preview before the next one." />
          <MeterCard name="Storage" used={20} total={20} state="at" unit="gigabyte" note="Photos wait until there's room." />
        </div>
      </section>
      <section className="gf-stack" aria-labelledby={`dc-recap-${density}`}>
        <SectionHeading id={`dc-recap-${density}`} icon="cal" title="This week" sub="What got done, what's stuck and what's next." />
        <Recap done={recapDone} blocked={recapBlocked} followUps={recapFollowUps} label="This week" />
      </section>
      <section className="gf-stack" aria-labelledby={`dc-qa-${density}`}>
        <SectionHeading id={`dc-qa-${density}`} icon="q" title="Questions" sub="Open a card to see where the answer lives." />
        <QAGrid label="Questions" items={qaItems} />
      </section>
      <section className="gf-stack" aria-labelledby={`dc-lanes-${density}`}>
        <SectionHeading id={`dc-lanes-${density}`} icon="map" title="Changes in flight" sub="Each change from staging to production." />
        <Lanes label="Changes in flight" items={laneItems} />
      </section>
    </main>
  </div>
);

/** A whole dashboard from library parts only: meters, the recap, question cards and lanes. */
export const WholeDashboard: Story = { render: () => page('default') };
/** The same page in the compact size (.gf-compact on the page). */
export const CompactDashboard: Story = { render: () => page('compact') };
