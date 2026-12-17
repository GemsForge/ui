// Synthetic data for the dashboard component stories (GemsForge/ui#98): a made-up studio's handbook
// flowing to its helpers. No real names, accounts or dates.
import type { BarListRow, StepListStep, TimelineLane, WeekTime } from '../src/index.js';
import type { ProcessMapColumn, ProcessMapLink, ProcessMapNode, ProcessMapProps } from '../src/index.js';

export const columns: ProcessMapColumn[] = [
  { id: 'live', title: 'Where rules live', icon: 'file' },
  { id: 'travel', title: 'How they travel', icon: 'send' },
  { id: 'read', title: 'Who reads them', icon: 'users' },
];

export const nodes: ProcessMapNode[] = [
  { id: 'handbook', column: 'live', title: 'Studio handbook', subtitle: 'handbook.md · v2.4', status: 'ok', icon: 'book', details: [
    { label: 'What it is', text: 'The rules every helper follows.', icon: 'q' },
    { label: 'When', text: 'Read at the start of every session.', icon: 'clock' },
    { label: 'Why it matters', text: 'Change it once and every helper follows.', icon: 'idea' },
  ], href: '#handbook', hrefLabel: 'Open the handbook' },
  { id: 'checklists', column: 'live', title: 'Checklists', subtitle: 'Launch · Review', status: 'ok', icon: 'check' },
  { id: 'notes', column: 'live', title: 'Saved notes', subtitle: 'Frozen in each task', status: 'broken', icon: 'save' },
  { id: 'sync', column: 'travel', title: 'Nightly copy', subtitle: 'Copies the handbook to each project', status: 'watch', icon: 'copy', times: ['2:00 AM'] },
  { id: 'fetch', column: 'travel', title: 'Fetch on start', subtitle: 'Reads the newest version', status: 'ok', icon: 'down' },
  { id: 'writer', column: 'read', title: 'Writing helper', subtitle: 'Drafts and edits', status: 'ok', icon: 'code', times: ['9:00 AM', '3:00 PM'] },
  { id: 'reviewer', column: 'read', title: 'Review helper', subtitle: 'Checks every draft', status: 'ok', icon: 'shield' },
  { id: 'digest', column: 'read', title: 'Weekly digest', subtitle: 'Scheduled task', status: 'broken', icon: 'cal', times: ['Fri 8:00 AM'] },
];

export const links: ProcessMapLink[] = [
  { from: 'handbook', to: 'sync', status: 'watch' },
  { from: 'handbook', to: 'fetch', status: 'ok' },
  { from: 'checklists', to: 'fetch', status: 'ok' },
  { from: 'sync', to: 'writer', status: 'watch' },
  { from: 'fetch', to: 'writer', status: 'ok' },
  { from: 'fetch', to: 'reviewer', status: 'ok' },
  { from: 'notes', to: 'digest', status: 'broken' },
];

export const statusLabels: ProcessMapProps['statusLabels'] = {
  ok: { label: 'Always current', meaning: 'Gets the newest version every time.' },
  watch: { label: 'Snapshot copy', meaning: 'Keeps its own copy, so it can fall behind.' },
  broken: { label: "Doesn't reach", meaning: 'The rule exists, but this helper never sees it.' },
};

export const mapProps: ProcessMapProps = { label: 'How the handbook reaches each helper', columns, nodes, links, statusLabels, suggestions: ['writer', 'digest'] };

/** Fixed "today" so the stories don't change from day to day. */
export const TODAY = '2026-03-02';
/** A renewal date for each status, counted from TODAY. */
export const RENEWAL_DATES: Record<string, string | null> = { ok: '2026-04-15', watch: '2026-03-16', broken: '2026-03-05', unknown: null, past: '2026-02-20' };

// Dashboard kit parts (GemsForge/ui#120): the same made-up studio's schedule, steps and counts.

/** A fixed "now" (Monday 1:30 PM) so stories and screenshots don't change with the clock. */
export const NOW: WeekTime = { day: 1, hour: 13.5 };

export const lanes: TimelineLane[] = [
  { name: 'Morning check', icon: 'eye', status: 'ok', note: 'Runs fine', times: [[7, 22], [12, 22], [16, 22], [21, 22]] },
  { name: 'Nightly copy', icon: 'copy', status: 'watch', note: 'Can fall behind', times: [[2, 0]] },
  { name: 'Weekly digest', icon: 'cal', status: 'broken', note: 'Has not run', times: [[9, 0]], days: [5] },
];

export const steps: StepListStep[] = [
  { title: 'Write the story', when: 'When you ask', actor: 'Writing helper', tags: [{ icon: 'file', label: 'Handbook' }] },
  { title: 'Build and check', when: 'Same day', actor: 'Builder', tags: [{ icon: 'code', label: 'Tests' }, { icon: 'shield', label: 'Review' }] },
  { title: 'Approve the release', when: 'Fridays', actor: 'You', you: true },
];

export const bars: BarListRow[] = [
  { label: 'Studio site', value: 12 },
  { label: 'Handbook', value: 7, status: 'watch' },
  { label: 'Weekly digest', value: 3, status: 'broken' },
  { label: 'Archive', value: 0 },
];

export const sections = [
  { id: 'kit-numbers', label: 'Numbers' },
  { id: 'kit-status', label: 'Status' },
  { id: 'kit-schedule', label: 'Schedule' },
  { id: 'kit-steps', label: 'Steps' },
];

/** Day rail events (#131): synthetic. */
export const railEvents = [
  { title: 'PR finisher runs', start: 9, end: 9.5, tone: 'agent' as const },
  { title: 'Client call', start: 10, end: 11, icon: 'users' },
  { title: 'Focus: Studio review', start: 13.5, end: 14.5, icon: 'bolt' },
  { title: 'Recap runs', start: 15, end: 15.5, tone: 'agent' as const },
  { title: 'Client review due', start: 17, end: 17.5, icon: 'flag', tone: 'watch' as const },
];

const stages = (ready: number, progress: number, review: number, staging: number, waiting = false) => [
  { stage: 'Ready', count: ready },
  { stage: 'In progress', count: progress },
  { stage: 'In review', count: review },
  { stage: 'On staging', count: staging, tone: waiting && staging ? ('watch' as const) : ('plain' as const) },
];

/** Stage board rows (#131): synthetic projects. */
export const boardRows = [
  { name: 'Sample site', sub: 'site + studio', stages: stages(4, 2, 2, 9, true), step: { text: 'Release', tone: 'watch' as const } },
  { name: 'Sample library', sub: 'components', stages: stages(2, 3, 1, 0) },
  { name: 'Sample app', sub: 'journaling app', stages: stages(5, 1, 0, 2) },
  { name: 'Sample wiki', sub: 'developer wiki', stages: stages(3, 0, 1, 0), step: { text: 'CI failing', tone: 'broken' as const } },
];
