// Synthetic data for the dashboard card stories (GemsForge/ui#151): a made-up recipe site's week.
// No real names, accounts or projects.
import type { Lane, QACardProps, RecapItem } from '../src/index.js';

export const recapDone: RecapItem[] = [
  { lead: 'Shipped the recipe search page', link: 'https://example.com/recipes/pull/12', date: '2026-12-16' },
  { lead: 'Moved photos to the new storage', date: '2026-12-17' },
  { lead: 'Fixed the print layout for long recipes', link: 'https://example.com/recipes/pull/14', date: '2026-12-18' },
];
export const recapBlocked: RecapItem[] = [
  { lead: 'Heading font waits for a web licence', link: 'https://example.com/recipes/issues/9', date: '2026-12-15' },
];
export const recapFollowUps: RecapItem[] = [
  { lead: 'Pick a newsletter tool', date: '2026-12-21' },
  { lead: 'Check ratings on a phone', link: 'javascript:alert(1)' },
];

export const qaItems: QACardProps[] = [
  { n: 1, question: 'Where does the site run?', answer: 'Static hosting with edge functions.', tone: 'ok', source: 'Hosting slot', href: 'https://example.com/recipes/notebook#hosting' },
  { n: 2, question: 'Which search option do we use?', answer: 'Still open: built-in index or a hosted service.', tone: 'todo', source: 'Search slot', href: 'https://example.com/recipes/notebook#search' },
  { n: 3, question: 'Can we use the heading font on the web?', answer: 'Not yet: the licence covers print only.', tone: 'flag', source: 'Fonts slot', href: 'https://example.com/recipes/issues/9' },
];

export const laneItems: Lane[] = [
  { lane: 'Recipe search', repo: 'example/recipes', steps: [
    { caption: 'staging', text: 'PR #12 merged', link: 'https://example.com/recipes/pull/12', tone: 'ok', word: 'Merged' },
    { caption: 'release', text: 'Release PR open', link: 'https://example.com/recipes/pull/15', tone: 'watch', word: 'In review' },
    { caption: 'production', text: 'Not yet' },
  ] },
  { lane: 'Print layout', repo: 'example/recipes', steps: [
    { caption: 'staging', text: 'PR #14 merged', tone: 'ok', word: 'Merged' },
    { caption: 'release', text: 'Build failed on the font step', tone: 'broken', word: 'Failed' },
    { caption: 'production', text: 'Waiting on release', tone: 'neutral', word: 'Waiting' },
  ] },
  { lane: 'Newsletter sign-up', repo: 'example/recipes-mail', steps: [
    { caption: 'staging', text: 'Proposed', tone: 'neutral' },
  ] },
];
