// Dashboard kit parts (GemsForge/ui#120): the eleven components taken from the dashboard kit
// (GemsForge/platform#105, catalog #156). One story per component shows its contract matrix; WholePage
// puts them together the way a dashboard uses them. Synthetic data only (dashboardSample.ts).
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import barList from '../contracts/BarList.contract.json';
import dayRail from '../contracts/DayRail.contract.json';
import dayTimeline from '../contracts/DayTimeline.contract.json';
import stageBoard from '../contracts/StageBoard.contract.json';
import sectionHeading from '../contracts/SectionHeading.contract.json';
import sectionNav from '../contracts/SectionNav.contract.json';
import statTile from '../contracts/StatTile.contract.json';
import statusCard from '../contracts/StatusCard.contract.json';
import statusKey from '../contracts/StatusKey.contract.json';
import statusPill from '../contracts/StatusPill.contract.json';
import stepList from '../contracts/StepList.contract.json';
import timeBadge from '../contracts/TimeBadge.contract.json';
import whoTag from '../contracts/WhoTag.contract.json';
import { BannerHeader, BarList, DayRail, DayTimeline, StageBoard, SectionHeading, SectionNav, StatTile, StatusCard, StatusKey, StatusPill, StepList, TimeBadge, WhoTag, nextRuns } from '../src/index.js';
import type { DashStatus } from '../src/index.js';
import { NOW, bars, boardRows, lanes, railEvents, sections, statusLabels, steps } from './dashboardSample.js';
import { Matrix, ThemeGrid } from './Matrix.js';

const meta = { title: 'Dashboard/Kit parts', parameters: { layout: 'fullscreen' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const text = 'a part that only shows text; nothing in it can be turned off';
const tone = (p: Record<string, unknown>, fallback: string) => String(p.tone ?? fallback);
const pad = (children: ReactNode) => <div className="gf-wrap gf-stack" style={{ paddingBlock: 24 }}>{children}</div>;

const matrices: Record<string, ReactNode> = {
  StatTile: (
    <Matrix contract={statTile} render={(p) => <StatTile value={12} label="Stories shipped" note="This month" {...p} />} states={{ 'text value': { value: '3 of 5', label: 'Helpers up to date' } }} notApplicable={{ disabled: text }} />
  ),
  StatusPill: <Matrix contract={statusPill} propNames={{ tones: 'status', variants: null }} render={(p) => <StatusPill status={(p.status as DashStatus) ?? 'ok'} label={p.label as string} />} states={{ 'page wording': { status: 'watch', label: 'Snapshot copy' } }} notApplicable={{ disabled: text }} />,
  StatusKey: <Matrix contract={statusKey} propNames={{ tones: null, variants: null }} render={(p) => <StatusKey labels={statusLabels} {...p} />} states={{ 'two statuses': { statuses: ['ok', 'broken'] } }} notApplicable={{ disabled: text }} />,
  TimeBadge: (
    <Matrix
      contract={timeBadge}
      render={(p) => (p.variant === 'countdown' ? <TimeBadge variant="countdown" hours={1.52} tone={tone(p, 'ok') as DashStatus} {...p}>Morning check</TimeBadge> : <TimeBadge>8:39 AM</TimeBadge>)}
      states={{ 'not scheduled': { variant: 'countdown', hours: Number.NaN }, 'days ahead': { variant: 'countdown', hours: 51 } }}
      notApplicable={{ disabled: text }}
    />
  ),
  WhoTag: <Matrix contract={whoTag} propNames={{ variants: null }} render={(p) => <WhoTag {...p}>{(p.children as ReactNode) ?? 'approve the release'}</WhoTag>} states={{ named: { name: 'Builder', children: 'opens the pull request' } }} notApplicable={{ disabled: text }} />,
  SectionHeading: <Matrix contract={sectionHeading} propNames={{ variants: null }} render={(p) => <SectionHeading title="What runs today" icon="clock" sub="Every scheduled task and when it runs next." level={3} {...p} />} states={{ 'title only': { sub: undefined } }} notApplicable={{ disabled: text }} />,
  SectionNav: <Matrix contract={sectionNav} propNames={{ variants: null, tones: null, sizes: null }} render={(p) => <SectionNav items={sections} label="Example sections" className="gf-story-static" {...p} />} states={{ hover: {} }} notApplicable={{ disabled: 'links are never disabled; a section that is missing is left out' }} />,
  StatusCard: (
    <Matrix
      contract={statusCard}
      propNames={{ variants: null }}
      render={(p) => (
        <StatusCard title="Studio handbook" icon="book" pill facts={[{ value: 4, label: 'Readers' }, { value: 1, label: 'Behind', status: 'watch' }, { value: 0, label: 'Missing' }]} note="Last read" time="8:39 AM" {...p}>
          {'children' in p ? (p.children as ReactNode) : 'The rules every helper follows.'}
        </StatusCard>
      )}
      states={{ 'who acts': { tone: 'broken', pill: "Doesn't reach", who: { tone: 'you', text: 'reconnect the digest' }, facts: [] }, 'title only': { pill: false, facts: [], note: undefined, time: undefined, children: undefined } }}
      notApplicable={{ disabled: 'a container; a broken thing says so in words' }}
    />
  ),
  StepList: <Matrix contract={stepList} propNames={{ variants: null, tones: null }} render={(p) => <StepList steps={steps} label="How a story ships" {...p} />} notApplicable={{ disabled: text }} />,
  BarList: <Matrix contract={barList} propNames={{ variants: null, tones: null }} render={(p) => <BarList rows={bars} label="Open stories by project" {...p} />} states={{ 'fixed scale': { max: 24 } }} notApplicable={{ disabled: text }} />,
  DayRail: <Matrix contract={dayRail} propNames={{ variants: null, tones: null }} render={(p) => <DayRail events={railEvents} now={NOW} label="Today's calendar" {...p} />} states={{ 'no now line': { now: null }, 'nothing scheduled': { events: [] } }} notApplicable={{ disabled: text }} />,
  StageBoard: <Matrix contract={stageBoard} propNames={{ variants: null, tones: null }} render={(p) => <StageBoard rows={boardRows} label="Projects by stage" {...p} />} states={{ 'no step column': { rows: boardRows.map(({ step: _s, ...r }) => r) }, empty: { rows: [] } }} notApplicable={{ disabled: text }} />,
  DayTimeline: <Matrix contract={dayTimeline} propNames={{ variants: null, tones: null }} render={(p) => <DayTimeline lanes={lanes} now={NOW} label="When each task runs" {...p} />} states={{ 'no now marker': { now: null } }} notApplicable={{ disabled: text }} />,
};

const one = (name: string): Story => ({ render: () => pad(matrices[name]) });
export const StatTiles = one('StatTile');
export const StatusPills = one('StatusPill');
export const StatusKeys = one('StatusKey');
export const TimeBadges = one('TimeBadge');
export const WhoTags = one('WhoTag');
export const SectionHeadings = one('SectionHeading');
export const SectionNavs = one('SectionNav');
export const StatusCards = one('StatusCard');
export const StepLists = one('StepList');
export const BarLists = one('BarList');
export const DayTimelines = one('DayTimeline');
export const DayRails = one('DayRail');
export const StageBoards = one('StageBoard');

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

/** A whole dashboard from the parts: band with tiles and key, section nav, then one section per question. */
export const WholePage: Story = {
  render: () => (
    <div>
      <BannerHeader variant="featured" titleLevel={1} title="Studio helpers" lead="Two helpers are current, one keeps a copy and one never gets the handbook." kicker="Sample dashboard">
        <div className="gf-stat-grid">
          <StatTile value={4} label="Helpers" icon="bot" />
          <StatTile value={2} label="Always current" icon="check" tone="ok" />
          <StatTile value={1} label="Snapshot copy" icon="eye" tone="watch" />
          <StatTile value={1} label="Doesn't reach" icon="unlink" tone="broken" />
        </div>
        <StatusKey labels={statusLabels} />
      </BannerHeader>
      <SectionNav items={sections} />
      <main className="gf-wrap gf-stack" style={{ paddingBlock: 32, gap: 40 }}>
        <section className="gf-stack" aria-labelledby="kit-numbers">
          <SectionHeading id="kit-numbers" icon="chart" title="How much is moving?" sub="Open stories in each project this week." />
          <div className="gf-stat-grid">
            <StatTile variant="plain" value={22} label="Open stories" note="Across four projects" />
            <StatTile variant="plain" value={7} label="Waiting on review" tone="watch" note="Oldest is 3 days" />
            <StatTile variant="plain" value={3} label="Blocked" tone="broken" note="All in the digest" />
          </div>
          <BarList rows={bars} label="Open stories by project" />
        </section>
        <section className="gf-stack" aria-labelledby="kit-status">
          <SectionHeading id="kit-status" icon="shield" title="Who has the current rules?" sub="Each helper and how it gets the handbook." />
          <div className="gf-grid">
            <StatusCard title="Writing helper" icon="code" tone="ok" pill="Always current" note="Read at" time="8:39 AM">Reads the handbook at the start of every session.</StatusCard>
            <StatusCard title="Nightly copy" icon="copy" tone="watch" pill="Snapshot copy" facts={[{ value: 1, label: 'Day behind', status: 'watch' }, { value: 4, label: 'Projects' }, { value: 0, label: 'Errors' }]} who={{ tone: 'agent', text: 'copies again tonight' }}>Keeps its own copy, so it can fall behind.</StatusCard>
            <StatusCard title="Weekly digest" icon="cal" tone="broken" pill="Doesn't reach" who={{ tone: 'you', text: 'reconnect the digest' }}>Never sees the handbook.</StatusCard>
          </div>
        </section>
        <section className="gf-stack" aria-labelledby="kit-schedule">
          <SectionHeading id="kit-schedule" icon="clock" title="What runs today?" sub="Every scheduled task and when it runs next." />
          <div className="gf-cluster">
            {nextRuns(lanes, NOW).map((run) => (
              <TimeBadge key={run.name} variant="countdown" hours={run.hours} tone={run.status} icon={run.icon}>{run.name}</TimeBadge>
            ))}
          </div>
          <DayTimeline lanes={lanes} now={NOW} label="When each task runs" />
        </section>
        <section className="gf-stack" aria-labelledby="kit-steps">
          <SectionHeading id="kit-steps" icon="map" title="How does a story ship?" sub="Three steps; the last one is yours." />
          <StepList steps={steps} label="How a story ships" />
        </section>
      </main>
    </div>
  ),
};

/** The Studio Today page the owner picked on 16 Dec 2026 (#131): tiles, the day strip, then the stage board. */
export const StudioToday: Story = {
  render: () => (
    <div>
      <BannerHeader variant="featured" titleLevel={1} title="Today" lead="2 projects wait on you. 1 is stuck. 3 events left today." kicker="Sample dashboard">
        <div className="gf-stat-grid">
          <StatTile value={2} label="Waiting on you" icon="user" tone="watch" />
          <StatTile value={1} label="Stuck" icon="alert" tone="broken" />
          <StatTile value={6} label="In review" icon="eye" />
          <StatTile value={3} label="Events left today" icon="cal" />
        </div>
      </BannerHeader>
      <main className="gf-wrap gf-stack" style={{ paddingBlock: 32, gap: 40 }}>
        <section className="gf-stack" aria-labelledby="today-day">
          <SectionHeading id="today-day" icon="cal" title="Your day" sub="Eastern time." />
          <DayTimeline lanes={lanes} now={NOW} label="Today" />
        </section>
        <section className="gf-stack" aria-labelledby="today-projects">
          <SectionHeading id="today-projects" icon="map" title="Projects" sub="Stories at each stage. Amber waits on you; red is stuck." />
          <StageBoard rows={boardRows} label="Projects by stage" />
        </section>
        <section className="gf-stack" aria-labelledby="today-rail" style={{ maxWidth: 360 }}>
          <SectionHeading id="today-rail" icon="clock" title="Day rail" sub="The same day as a planner column." />
          <DayRail events={railEvents} now={NOW} label="Today's calendar" />
        </section>
      </main>
    </div>
  ),
};
