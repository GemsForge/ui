// Synthetic data for the project notebook stories (GemsForge/ui#149): a made-up recipe site's notebook.
// No real names, accounts or projects.
import type { SlotBranch, StatusTableColumn, StatusTableGroup } from '../src/index.js';

export const slotBranches: SlotBranch[] = [
  { name: 'Build', slots: [
    { name: 'Hosting', tone: 'ok', chosen: 'Static hosting with edge functions.', example: 'A preview link for every change' },
    { name: 'Database', tone: 'ok', chosen: 'A small SQL database for recipes and ratings.' },
    { name: 'Search', tone: 'watch', chosen: 'Two options left: built-in index or a hosted search service.' },
    { name: 'Sign-in', tone: 'neutral', chosen: 'Proposed: email links, no passwords.' },
  ] },
  { name: 'Look', slots: [
    { name: 'Theme', tone: 'ok', chosen: 'Forest theme, light and dark.' },
    { name: 'Fonts', tone: 'broken', word: 'Blocked', chosen: 'The heading font needs a web licence first.' },
    { name: 'Photos', tone: 'watch', chosen: 'Not picked: stock photos or the cook\'s own.' },
  ] },
  { name: 'Content', slots: [
    { name: 'Recipes', tone: 'ok', chosen: '24 sample recipes in Markdown.' },
    { name: 'Newsletter', tone: 'neutral', chosen: 'Proposed: a monthly email of new recipes.' },
  ] },
];

export const slotColumns: StatusTableColumn[] = [
  { label: 'Chosen', definition: 'What the project uses for this slot today.' },
  { label: 'Status' },
  { label: 'Open items', num: true, definition: 'Questions or tasks left before the slot is settled.' },
];

export const slotGroups: StatusTableGroup[] = [
  { name: 'Build', rows: [
    { header: 'Hosting', tone: 'ok', cells: ['Static hosting', { value: 'Chosen', pill: 'ok' }, 0] },
    { header: 'Search', tone: 'watch', definition: 'How readers find a recipe by name or ingredient.', cells: [{ value: 'Undecided', definition: 'Two options left.', example: 'A built-in index' }, { value: 'Open', pill: 'watch' }, { value: 2, tone: 'watch' }] },
    { header: 'Sign-in', tone: 'neutral', cells: ['Email links', 'Proposed', 1] },
  ] },
  { name: 'Look', rows: [
    { header: 'Theme', tone: 'ok', cells: ['Forest', { value: 'Chosen', pill: 'ok' }, 0] },
    { header: 'Fonts', tone: 'broken', cells: ['No web licence', { value: 'Blocked', pill: 'broken' }, { value: 1, tone: 'broken' }] },
  ] },
];

export const slotWords = { ok: 'Chosen', watch: 'Open', broken: 'Blocked', neutral: 'Proposed' } as const;
