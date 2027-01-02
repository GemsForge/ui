// The @gemsforge/ui catalog stories (GemsForge/ui#11): one story per screen-sized example, rendered to
// static HTML by scripts/smoke.mjs and checked with axe in every theme and mode. Every component contract
// must appear in at least one story's `components` (test/accessibility.test.mjs). Storybook (#12) can
// reuse these. Synthetic content only.
import { createElement as h, Fragment } from 'react';
import {
  AppShell, AuthLayout, BannerHeader, Breadcrumb, Button, Card, DashboardLayout, Dialog, ErrorSummary, Field, FieldGroup,
  FirstRunLayout, FormActions, GlowCard, Icon, ListDetailLayout, PrismMark, ProcessMap, RenewalCountdown, SettingsLayout, Tag, TagGroup, TextField,
  BarList, DayRail, DayTimeline, SectionHeading, StageBoard, SectionNav, SegmentedToggle, IconButton, StatTile, StatusCard, StatusKey, StatusPill, StepList, TimeBadge, WhoTag,
  SlotTree, StatusTable, Term,
  Lanes, MeterCard, QAGrid, Recap,
  Checklist,
  EditableText, EditSurface, Workspace,
  AppLogo, FlowMap, Initials, ItemLabel, KindIcon, NextUp, WorkBoard,
} from '@gemsforge/ui';
import { SearchForm, SettingsForm, SignInForm, SignUpForm } from '@gemsforge/ui/forms';

const noop = () => {};
const star = h('svg', { viewBox: '0 0 20 20', width: 20, height: 20, fill: 'currentColor' }, h('path', { d: 'M10 2l2.4 5 5.6.6-4.2 3.8 1.2 5.6L10 14.2 5 17l1.2-5.6L2 7.6l5.6-.6z' }));
const copyIcon = h('svg', { viewBox: '0 0 20 20', width: 18, height: 18, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8 }, h('path', { d: 'M7 7h9.5v9.5H7zM13 7V3.5H3.5V13H7' }));
const nav = [
  { href: '#home', label: 'Home', icon: star, current: true },
  { href: '#entries', label: 'Entries', icon: star },
  { href: '#settings', label: 'Settings', icon: star },
];
const brand = h('a', { href: '#home', className: 'gf-cluster', style: { color: 'inherit', minHeight: 'var(--target-min)' } }, h(PrismMark, { size: 20 }), 'Logbook');
const groupNav = [
  { label: 'Content', items: ['Pages', 'Posts', 'Media', 'Comments'].map((l, i) => ({ href: `#${l.toLowerCase()}`, label: l, current: i === 0 })) },
  { label: 'People', items: ['Clients', 'Leads', 'Team', 'Inbox'].map((l) => ({ href: `#${l.toLowerCase()}`, label: l })) },
  { label: 'Settings', items: ['Brand', 'Billing', 'Domains', 'Exports'].map((l) => ({ href: `#${l.toLowerCase()}`, label: l })) },
];
const page = (...children) => h('main', { className: 'gf-wrap gf-stack', style: { paddingBlock: 24 } }, h('h1', null, 'Catalog'), ...children);

/** @type {{ name: string, components: string[], render: () => import('react').ReactElement }[]} */
export const stories = [
  {
    name: 'buttons-and-tags',
    components: ['Button', 'Tag', 'TagGroup', 'Icon'],
    render: () => page(
      h('div', { className: 'gf-cluster' },
        h(Button, null, 'Save'), h(Button, { variant: 'outline' }, 'Outline'), h(Button, { variant: 'ghost' }, 'Ghost'),
        h(Button, { tone: 'danger' }, 'Delete'), h(Button, { tone: 'neutral' }, 'Neutral'), h(Button, { loading: true }, 'Saving'),
        h(Button, { disabled: true }, 'Disabled'), h(Button, { pressed: true }, 'Pressed'), h(Button, { href: '#x', variant: 'outline' }, 'Link'),
        h(Button, { label: 'Favourite', startIcon: star })),
      h('div', { className: 'gf-cluster' },
        ...['neutral', 'accent', 'ok', 'warn', 'danger', 'info'].map((tone) => h(Tag, { key: tone, tone }, tone))),
      h(TagGroup, { label: 'Active filters', tone: 'accent', items: [{ id: 'work', label: 'Work' }, { id: 'home', label: 'Home' }], onRemove: noop }),
      h(TagGroup, { label: 'Category', selectionMode: 'single', defaultSelectedKeys: ['bills'], items: [{ id: 'bills', label: 'Bills' }, { id: 'travel', label: 'Travel' }] }),
      h('p', { className: 'gf-cluster' }, h(Icon, { label: 'Starred' }, star), 'Starred')),
  },
  {
    name: 'fields',
    components: ['TextField', 'Field', 'FieldGroup', 'FormActions', 'ErrorSummary'],
    render: () => page(
      h(Card, { title: 'Contact details' },
        h(ErrorSummary, { errors: [{ id: 's-email', message: 'Enter an email address like name@example.com' }] }),
        h(TextField, { label: 'Name', required: true, defaultValue: 'Alex Sample', autoComplete: 'name' }),
        h(TextField, { id: 's-email', label: 'Email', kind: 'email', required: true, defaultValue: 'alex@', error: 'Enter an email address like name@example.com' }),
        h(TextField, { label: 'Notes', multiline: true, hint: 'Don’t include account numbers.' }),
        h(TextField, { label: 'Reference', defaultValue: 'GF-0001', readOnly: true, width: 'short' }),
        h(Field, { label: 'Topic', hint: 'Pick the closest' }, h('select', { className: 'gf-input' }, h('option', null, 'Website'), h('option', null, 'Workflow'))),
        h(FieldGroup, { legend: 'Contact by', hint: 'Choose any', error: 'Choose how we should contact you' },
          h('label', { className: 'gf-check' }, h('input', { type: 'checkbox' }), 'Email'),
          h('label', { className: 'gf-check' }, h('input', { type: 'checkbox' }), 'Phone')),
        h(FormActions, null, h(Button, { variant: 'ghost' }, 'Cancel'), h(Button, null, 'Save')))),
  },
  {
    name: 'form-templates',
    components: ['Form'],
    render: () => page(
      h(SearchForm, { onSubmit: noop, label: 'Search entries' }),
      h('div', { className: 'gf-grid' },
        h(Card, { title: 'Sign in' }, h(SignInForm, { onSubmit: noop })),
        h(Card, { title: 'Create an account' }, h(SignUpForm, { onSubmit: noop })),
        h(Card, { title: 'Settings' }, h(SettingsForm, { onSubmit: noop, onCancel: noop, defaultValues: { name: 'Alex Sample', email: 'alex@example.com' } })))),
  },
  {
    name: 'cards-and-variants',
    components: ['Card', 'GlowCard', 'BannerHeader', 'PrismMark'],
    render: () => page(
      h(BannerHeader, { title: 'Journal', lead: 'Your entries this week, in one calm place.', actions: h(Button, null, 'New entry') }),
      h('div', { className: 'gf-grid' },
        h(Card, { title: 'Raised', hint: 'The default' }, h('p', null, 'Content')),
        h(Card, { title: 'Quiet', variant: 'quiet' }, h('p', null, 'Secondary')),
        h(Card, { title: 'Featured', variant: 'featured' }, h('p', null, 'The one that stands out')),
        h(GlowCard, { title: 'Glow', accent: true }, h('p', null, '12 entries'))),
      h('p', { className: 'gf-cluster' }, h(PrismMark, { size: 24 }), h(PrismMark, { size: 32, label: 'GemsForge' }))),
  },
  {
    name: 'dialog',
    components: ['Dialog'],
    render: () => page(
      h(Button, { tone: 'danger' }, 'Delete entry'),
      h(Dialog, { open: true, onClose: noop, tone: 'danger', title: 'Delete entry?', description: 'This can’t be undone.', actions: h(Fragment, null, h(Button, { variant: 'ghost' }, 'Cancel'), h(Button, { tone: 'danger' }, 'Delete')) })),
  },
  {
    name: 'shell-dashboard',
    components: ['AppShell'],
    render: () => h(AppShell, { brand, nav, actions: h(Button, { variant: 'ghost' }, 'Account') },
      h(DashboardLayout, { title: 'Good morning', lead: 'Your week at a glance.', actions: h(Button, null, 'New entry'), metrics: h(Fragment, null, h(Card, { title: '12 entries', variant: 'quiet' }), h(Card, { title: '3 drafts', variant: 'quiet' })) },
        h(Card, { title: 'Recent' }, h('p', null, 'Morning pages')))),
  },
  {
    name: 'shell-list-detail',
    components: ['AppShell'],
    render: () => h(AppShell, { brand, nav },
      h(ListDetailLayout, { title: 'Entries', list: h('ul', { className: 'gf-nav', style: { flexDirection: 'column' } }, h('li', null, h('a', { className: 'gf-nav-link', href: '#a', 'aria-current': 'page' }, 'Client call notes'))), detail: h(Card, { title: 'Client call notes' }, h('p', null, 'Follow up on Friday.')) })),
  },
  {
    name: 'shell-settings',
    components: ['AppShell', 'SettingsLayout'],
    render: () => h(AppShell, { brand, nav },
      h(SettingsLayout, { title: 'Settings', sections: [{ href: '#profile', label: 'Profile', current: true }, { href: '#security', label: 'Security' }] },
        h(Card, { title: 'Profile' }, h(SettingsForm, { onSubmit: noop, defaultValues: { name: 'Alex Sample', email: 'alex@example.com' } })))),
  },
  {
    name: 'workspace',
    components: ['AppShell', 'Workspace', 'EditSurface', 'EditableText'],
    render: () => h(AppShell, { brand, nav },
      h(DashboardLayout, { title: 'Booking' },
        h(Workspace, { label: 'Booking sections', value: 'page', onChange: noop, style: { gridColumn: '1 / -1' }, sections: [{ value: 'page', label: 'Booking page' }, { value: 'hours', label: 'Hours', badge: '1 to fix' }, { value: 'off', label: 'Days off' }] },
          h(EditSurface, { title: 'Booking page', status: 'Unsaved changes', actions: h(Button, null, 'Publish') },
            h(EditableText, { as: 'h3', label: 'Heading', value: 'Book a visit', onChange: noop }),
            h(EditableText, { as: 'p', label: 'Message', multiline: true, value: 'Pick a time that suits you.', onChange: noop }),
            h(EditableText, { className: 'gf-btn', label: 'Button', value: 'Choose a time', onChange: noop }))))),
  },
  {
    name: 'breadcrumb',
    components: ['Breadcrumb'],
    render: () => h(AppShell, { brand, nav },
      h(Breadcrumb, { items: [{ href: '#studio', label: 'Studio' }, { href: '#content', label: 'Content and media' }, { href: '#guides', label: 'Guides for new clients' }, { label: 'How to prepare your brand files' }] }),
      h(DashboardLayout, { title: 'How to prepare your brand files' }, h(Card, { title: 'Outline' }, h('p', null, 'Logos, colours and fonts.'))),
      h('div', { className: 'gf-inverse', style: { padding: 24 } }, h(Breadcrumb, { label: 'Trail on a dark surface', items: [{ href: '#studio', label: 'Studio' }, { label: 'Pages' }] }))),
  },
  {
    name: 'icon-button',
    components: ['IconButton'],
    render: () => page(
      h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 8 } },
        ...['outline', 'quiet'].flatMap((variant) => ['neutral', 'primary', 'danger'].map((tone) =>
          h(IconButton, { key: `${variant} ${tone}`, variant, tone, label: `Copy, ${variant} ${tone}`, icon: copyIcon }))),
        h(IconButton, { label: 'Copying', icon: copyIcon, loading: true }),
        h(IconButton, { label: 'Not available', icon: copyIcon, disabled: true })),
      h('div', { className: 'gf-inverse', style: { padding: 24 } }, h(IconButton, { variant: 'quiet', label: 'Copy on a dark surface', icon: copyIcon }))),
  },
  {
    name: 'segmented-toggle',
    components: ['SegmentedToggle'],
    render: () => page(
      h(SegmentedToggle, { label: 'Insights period', value: 'week', onChange: noop, options: [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }] }),
      h('div', { className: 'gf-inverse', style: { padding: 24 } }, h(SegmentedToggle, { label: 'Entries filter', value: 'notes', onChange: noop, options: [{ value: 'all', label: 'All' }, { value: 'notes', label: 'Notes' }, { value: 'guided', label: 'Guided reflections' }] }))),
  },
  {
    // GemsForge/ui#130: twelve grouped destinations (a Menu drawer below 900px) and a full-screen toggle. Page
    // actions portal in after mount, so this static render shows the app-wide actions only.
    name: 'shell-sections',
    components: ['AppShell'],
    render: () => h(AppShell, { brand, nav: groupNav, fullScreenToggle: true, actions: h(Button, { variant: 'ghost' }, 'Account') },
      h(DashboardLayout, { title: 'Pages', lead: 'Eight pages, two drafts.' }, h(Card, { title: 'Home', variant: 'quiet' }, h('p', null, 'Last edited this week.')))),
  },
  {
    name: 'shell-sections-full-screen',
    components: ['AppShell'],
    render: () => h(AppShell, { brand, nav: groupNav, fullScreenToggle: true, defaultFullScreen: true },
      h(DashboardLayout, { title: 'Pages' }, h(Card, { title: 'Home', variant: 'quiet' }, h('p', null, 'Last edited this week.')))),
  },
  {
    name: 'auth',
    components: [],
    render: () => h(AuthLayout, { brand, title: 'Sign in', footer: h('a', { href: '#privacy' }, 'Privacy') }, h(SignInForm, { onSubmit: noop })),
  },
  {
    name: 'first-run',
    components: [],
    render: () => h(FirstRunLayout, { brand, title: 'Name your workspace', steps: ['Account', 'Workspace', 'Invite', 'Done'], current: 1, actions: h(Fragment, null, h(Button, { variant: 'ghost' }, 'Back'), h(Button, null, 'Continue')) }, h('p', null, 'Most people use their team name.')),
  },
  {
    name: 'dashboard',
    components: ['ProcessMap', 'RenewalCountdown'],
    render: () => page(
      h(ProcessMap, {
        label: 'How the handbook reaches each helper',
        defaultSelected: 'handbook',
        statusLabels: { ok: { label: 'Always current', meaning: 'Gets the newest version every time.' }, watch: { label: 'Snapshot copy', meaning: 'Keeps its own copy, so it can fall behind.' }, broken: { label: "Doesn't reach", meaning: 'This helper never sees it.' } },
        columns: [{ id: 'live', title: 'Where rules live', icon: 'file' }, { id: 'travel', title: 'How they travel', icon: 'send' }, { id: 'read', title: 'Who reads them', icon: 'users' }],
        nodes: [
          { id: 'handbook', column: 'live', title: 'Studio handbook', subtitle: 'v2.4', status: 'ok', icon: 'book', details: [{ label: 'When', text: 'Every session.', icon: 'clock' }] },
          { id: 'notes', column: 'live', title: 'Saved notes', status: 'broken', icon: 'save' },
          { id: 'sync', column: 'travel', title: 'Nightly copy', status: 'watch', icon: 'copy', times: ['2:00 AM'] },
          { id: 'writer', column: 'read', title: 'Writing helper', status: 'ok', icon: 'code' },
          { id: 'digest', column: 'read', title: 'Weekly digest', status: 'broken', icon: 'cal' },
        ],
        links: [{ from: 'handbook', to: 'sync', status: 'watch' }, { from: 'sync', to: 'writer', status: 'watch' }, { from: 'notes', to: 'digest', status: 'broken' }],
      }),
      h('div', { className: 'gf-grid' },
        h(RenewalCountdown, { name: 'Sample Pro plan', date: '2026-03-05', today: '2026-03-02', goal: 'cancel', plan: 'Pro, monthly', estimated: true, onDateChange: noop }),
        h(RenewalCountdown, { name: 'Sample Team plan', date: '2026-04-15', today: '2026-03-02', plan: 'Team, yearly', manageHref: '#billing' }),
        h(RenewalCountdown, { name: 'Next plan', plan: 'Date not recorded yet' }))),
  },
  {
    // The dashboard kit parts (#120) as one page, on synthetic data and a fixed "now".
    name: 'dashboard-kit',
    components: ['BarList', 'DayTimeline', 'SectionHeading', 'SectionNav', 'StatTile', 'StatusCard', 'StatusKey', 'StatusPill', 'StepList', 'TimeBadge', 'WhoTag'],
    render: () => h(Fragment, null,
      h(SectionNav, { items: [{ id: 'numbers', label: 'Numbers' }, { id: 'status', label: 'Status' }, { id: 'schedule', label: 'Schedule' }] }),
      page(
        h(StatusKey, { labels: { ok: { label: 'Always current' }, watch: { label: 'Snapshot copy' }, broken: { label: "Doesn't reach" } } }),
        h(SectionHeading, { id: 'numbers', icon: 'chart', title: 'How much is moving?', sub: 'Open stories in each project.' }),
        h('div', { className: 'gf-stat-grid' },
          h(StatTile, { value: 4, label: 'Helpers', icon: 'bot' }), h(StatTile, { value: 2, label: 'Always current', tone: 'ok', icon: 'check' }),
          h(StatTile, { value: 1, label: 'Snapshot copy', tone: 'watch', icon: 'eye' }), h(StatTile, { value: 1, label: "Doesn't reach", tone: 'broken', icon: 'unlink' }),
          h(StatTile, { variant: 'plain', value: 22, label: 'Open stories', note: 'Across four projects' })),
        h(BarList, { label: 'Open stories by project', rows: [{ label: 'Studio site', value: 12 }, { label: 'Handbook', value: 7, status: 'watch' }, { label: 'Weekly digest', value: 3, status: 'broken' }] }),
        h(SectionHeading, { id: 'status', icon: 'shield', title: 'Who has the current rules?', tone: 'broken' }),
        h('div', { className: 'gf-grid' },
          h(StatusCard, { title: 'Writing helper', icon: 'code', tone: 'ok', pill: 'Always current', note: 'Read at', time: '8:39 AM' }, 'Reads the handbook every session.'),
          h(StatusCard, { title: 'Nightly copy', icon: 'copy', tone: 'watch', pill: true, facts: [{ value: 1, label: 'Day behind', status: 'watch' }, { value: 4, label: 'Projects' }], who: { tone: 'agent', text: 'copies again tonight' } }),
          h(StatusCard, { title: 'Weekly digest', icon: 'cal', tone: 'broken', pill: "Doesn't reach", who: { tone: 'you', text: 'reconnect the digest' } }),
          h(StatusCard, { title: 'Archive' }, 'No status yet.')),
        h('p', { className: 'gf-cluster' }, h(StatusPill, { status: 'ok' }), h(StatusPill, { status: 'watch' }), h(StatusPill, { status: 'broken' }), h(WhoTag, { tone: 'you' }, 'approve the release'), h(WhoTag, null, 'opens the pull request')),
        h(SectionHeading, { id: 'schedule', icon: 'clock', title: 'What runs today?' }),
        h('p', { className: 'gf-cluster' }, h(TimeBadge, null, '8:39 AM'), h(TimeBadge, { variant: 'countdown', hours: 1.5 }, 'Morning check'), h(TimeBadge, { variant: 'countdown', hours: 30, tone: 'watch' }, 'Nightly copy'), h(TimeBadge, { variant: 'countdown', tone: 'broken' }, 'Weekly digest')),
        h(DayTimeline, { label: 'When each task runs', now: { day: 1, hour: 13.5 }, lanes: [
          { name: 'Morning check', icon: 'eye', status: 'ok', note: 'Runs fine', times: [[7, 22], [16, 22]] },
          { name: 'Nightly copy', icon: 'copy', status: 'watch', note: 'Can fall behind', times: [[2, 0]] },
          { name: 'Weekly digest', icon: 'cal', status: 'broken', note: 'Has not run', times: [[9, 0]], days: [5] }] }),
        h(StepList, { label: 'How a story ships', steps: [{ title: 'Write the story', when: 'When you ask', actor: 'Writing helper' }, { title: 'Approve the release', when: 'Fridays', you: true, tags: [{ icon: 'shield', label: 'Review' }] }] }))),
  },
  {
    // The Studio Today parts (#131): the stage board and the day rail, on synthetic data and a fixed "now".
    name: 'studio-today',
    components: ['DayRail', 'StageBoard'],
    render: () => page(
      h(SectionHeading, { id: 'projects', icon: 'map', title: 'Projects', sub: 'Stories at each stage. Amber waits on you; red is stuck.' }),
      h(StageBoard, { label: 'Projects by stage', rows: [
        { name: 'Sample site', sub: 'site + studio', stages: [{ stage: 'Ready', count: 4 }, { stage: 'In progress', count: 2 }, { stage: 'In review', count: 2 }, { stage: 'On staging', count: 9, tone: 'watch' }], step: { text: 'Release', tone: 'watch' } },
        { name: 'Sample library', sub: 'components', stages: [{ stage: 'Ready', count: 2 }, { stage: 'In progress', count: 3 }, { stage: 'In review', count: 1 }, { stage: 'On staging', count: 0 }] },
        { name: 'Sample wiki', sub: 'developer wiki', stages: [{ stage: 'Ready', count: 3 }, { stage: 'In progress', count: 0 }, { stage: 'In review', count: 1 }, { stage: 'On staging', count: 0 }], step: { text: 'CI failing', tone: 'broken' } }] }),
      h(SectionHeading, { id: 'day', icon: 'cal', title: 'Your day' }),
      h('div', { style: { maxWidth: 360 } }, h(DayRail, { label: "Today's calendar", now: { day: 1, hour: 13.5 }, events: [
        { title: 'PR finisher runs', start: 9, tone: 'agent' }, { title: 'Client call', start: 10, end: 11, icon: 'users' },
        { title: 'Focus: Studio review', start: 13.5, end: 14.5, icon: 'bolt' }, { title: 'Client review due', start: 17, icon: 'flag', tone: 'watch' }] }))),
  },
  {
    // The project notebook parts (#149): slot tree, a grouped slot table with pills, toned numbers and terms.
    name: 'project-notebook',
    components: ['SlotTree', 'StatusTable', 'Term'],
    render: () => page(
      h('p', null, 'Every project has a ', h(Term, { definition: 'A part of the project that needs one choice.', example: 'Search' }, 'slot'), ' for each decision.'),
      h(SlotTree, { root: 'Recipe site', label: 'Recipe site slots', branches: [
        { name: 'Build', slots: [{ name: 'Hosting', tone: 'ok', chosen: 'Static hosting.' }, { name: 'Search', tone: 'watch' }, { name: 'Sign-in', tone: 'neutral', chosen: 'Email links.' }] },
        { name: 'Look', slots: [{ name: 'Theme', tone: 'ok', chosen: 'Forest.' }, { name: 'Fonts', tone: 'broken', chosen: 'Needs a licence.' }] }] }),
      h(StatusTable, { caption: 'Slots by branch', rowHeader: 'Slot', showKey: true, countWord: 'slots', toneWords: { ok: 'Chosen', watch: 'Open', broken: 'Blocked', neutral: 'Proposed' },
        columns: [{ label: 'Chosen', definition: 'What the project uses today.' }, { label: 'Status' }, { label: 'Open items', num: true }],
        groups: [
          { name: 'Build', rows: [{ header: 'Hosting', tone: 'ok', cells: ['Static hosting', { value: 'Chosen', pill: 'ok' }, 0] }, { header: 'Search', tone: 'watch', cells: [{ value: 'Undecided', definition: 'Two options left.' }, { value: 'Open', pill: 'watch' }, { value: 2, tone: 'watch' }] }, { header: 'Sign-in', tone: 'neutral', cells: ['Email links', 'Proposed', 1] }] },
          { name: 'Look', rows: [{ header: 'Fonts', tone: 'broken', cells: ['No licence', { value: 'Blocked', pill: 'broken' }, { value: 1, tone: 'broken' }] }] }] })),
  },
  {
    // The dashboard cards (#151): meters in each state, a recap with an unsafe link left as text, question cards and lanes.
    name: 'dashboard-cards',
    components: ['MeterCard', 'Recap', 'QACard', 'Lanes'],
    render: () => page(
      h('div', { className: 'gf-grid' },
        h(MeterCard, { name: 'Agent seats', used: 3, total: 5, state: 'ok' }),
        h(MeterCard, { name: 'Preview links', used: 9, total: 10, state: 'near', note: 'Close an old preview first.' }),
        h(MeterCard, { name: 'Storage', used: 20, total: 20, state: 'at' })),
      h(Recap, { label: 'This week',
        done: [{ lead: 'Shipped recipe search', link: 'https://example.com/pull/12', date: '2026-12-16' }],
        blocked: [{ lead: 'Font licence', link: 'javascript:alert(1)', date: '2026-12-15' }] }),
      h(QAGrid, { label: 'Questions', items: [
        { n: 1, question: 'Where does the site run?', answer: 'Static hosting.', tone: 'ok', source: 'Hosting slot', href: 'https://example.com/notebook#hosting' },
        { n: 2, question: 'Which search?', answer: 'Still open.', tone: 'todo', href: 'https://example.com/notebook#search' },
        { n: 3, question: 'Can we use the font?', answer: 'Not yet.', tone: 'flag', source: 'Fonts slot' }] }),
      h(Lanes, { label: 'Changes in flight', items: [
        { lane: 'Recipe search', repo: 'example/recipes', steps: [
          { caption: 'staging', text: 'PR #12 merged', link: 'https://example.com/pull/12', tone: 'ok', word: 'Merged' },
          { caption: 'release', text: 'Release PR open', tone: 'watch', word: 'In review' },
          { caption: 'production', text: 'Not yet' }] }] })),
  },
  {
    // The collapsible checklist (#158): one list with a step to do, one folded because every step is done.
    name: 'checklist',
    components: ['Checklist'],
    render: () => page(
      h(Checklist, { label: 'Setup steps', noun: 'setup steps', items: [
        { title: 'Open the app and choose the workspace folder for this project', done: true },
        { title: 'Send your first message', done: false }] }),
      h(Checklist, { label: 'Done steps', items: [{ title: 'Install', done: true }, { title: 'Sign in', done: true }] })),
  },
  {
    // The default screen look (#301): what needs you, one strong table with pictures, and a flow map.
    name: 'default-look',
    components: ['NextUp', 'StatusTable', 'ItemLabel', 'Initials', 'KindIcon', 'AppLogo', 'FlowMap', 'WorkBoard'],
    render: () => page(
      h(WorkBoard, { label: 'Work by status', headingLevel: 2, columns: [{ label: 'Due' }], groups: [{ name: 'Needs you', tone: 'broken', rows: [{ header: 'Priya Shah', tone: 'broken', cells: ['Today'] }] }, { name: 'Done', tone: 'neutral', rows: [] }] }),
      h(NextUp, { title: '1 client needs you today', action: h(Button, null, 'Call Jordan'), counts: [{ value: 1, label: 'Waiting', status: 'watch' }, { value: 1, label: 'Done' }] }, 'A form is missing.'),
      h(StatusTable, { caption: 'Work', rowHeader: 'Client', emphasis: 'strong', rowWords: 'hidden', columns: [{ label: 'Status' }, { label: 'Kind' }, { label: 'Came from' }],
        rows: [
          { header: h(ItemLabel, { media: h(Initials, { name: 'Jordan Ellis' }), note: 'Call back' }, 'Jordan Ellis'), tone: 'broken', cells: [{ value: 'Late', pill: 'broken', icon: 'clock' }, h(ItemLabel, { media: h(KindIcon, { icon: 'file', color: 'blue' }) }, 'Tax return'), h(AppLogo, { app: 'gmail' })] },
          { header: h(ItemLabel, { media: h(Initials, { name: 'Marcus Lee' }) }, 'Marcus Lee'), tone: 'watch', cells: [{ value: 'Waiting', pill: 'watch' }, h(ItemLabel, { media: h(KindIcon, { icon: 'cal', color: 'orange' }) }, 'Booking'), h(AppLogo, { app: 'whatsapp' })] },
          { header: h(ItemLabel, { media: h(Initials, { name: 'Sam Okafor' }) }, 'Sam Okafor'), done: true, cells: [{ value: 'Done', pill: 'neutral' }, h(ItemLabel, { media: h(KindIcon, { icon: 'file', color: 'blue' }) }, 'Tax return'), h(AppLogo, { app: 'gmail' })] }] }),
      h(FlowMap, { label: 'How a return gets filed', steps: [{ title: 'Papers come in', icon: 'folder', color: 'blue', who: 'Client' }, { title: 'You check', icon: 'eye', color: 'orange', who: 'You', you: true }] })),
  },
];
