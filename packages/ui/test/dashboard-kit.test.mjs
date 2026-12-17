// Dashboard kit parts (GemsForge/ui#120) in jsdom: what each part renders and says to assistive technology,
// and the pure time helpers. Layout (sticky nav, container queries, contrast) is checked in a browser.
import './dom.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { JSDOM } from 'jsdom';
import { BarList, DayRail, DayTimeline, StageBoard, ProcessMap, SectionHeading, SectionNav, StatTile, StatusCard, StatusKey, StatusPill, StepList, TimeBadge, WhoTag, formatClock, formatDuration, nextRuns, nowIn } from '@gemsforge/ui';

const render = (el) => new JSDOM(`<body>${renderToString(el)}</body>`).window.document.body;
const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();

test('formatClock and formatDuration match the dashboard kit', () => {
  assert.equal(formatClock(8, 39), '8:39 AM');
  assert.equal(formatClock(0, 0), '12:00 AM');
  assert.equal(formatClock(12, 5), '12:05 PM');
  assert.equal(formatClock(21, 22), '9:22 PM');
  assert.equal(formatDuration(0.75), '45m');
  assert.equal(formatDuration(1.52), '1h 31m');
  assert.equal(formatDuration(51), '2d 3h');
  assert.equal(formatDuration(0.999), '1h 0m', 'rounds the whole duration before splitting units');
  for (const bad of [NaN, Infinity, -1]) assert.equal(formatDuration(bad), 'Not scheduled');
});

test('nowIn reads the weekday and hour in a time zone', () => {
  const at = new Date('2026-03-02T18:30:00Z'); // a Monday
  assert.deepEqual(nowIn('America/New_York', at), { day: 1, hour: 13.5 });
  assert.deepEqual(nowIn('UTC', at), { day: 1, hour: 18.5 });
});

test('nextRuns sorts by soonest, wraps to tomorrow and skips days a lane does not run', () => {
  const lanes = [
    { name: 'Daily', status: 'ok', times: [[7, 0], [16, 0]] },
    { name: 'Early', status: 'watch', times: [[2, 0]] },
    { name: 'Fridays', status: 'broken', times: [[9, 0]], days: [5] },
    { name: 'Never', status: 'ok', times: [] },
  ];
  const runs = nextRuns(lanes, { day: 1, hour: 13.5 });
  assert.deepEqual(runs.map((r) => r.name), ['Daily', 'Early', 'Fridays']);
  assert.equal(runs[0].hours, 2.5);
  assert.equal(runs[1].hours, 12.5);
  assert.equal(runs[2].hours, 4 * 24 - 4.5);
});

test('StatusPill shows an icon and a word, and an unknown status never reads as healthy', () => {
  const ok = render(h(StatusPill, { status: 'ok' })).firstElementChild;
  assert.equal(ok.className, 'gf-status-pill gf-st-ok');
  assert.equal(text(ok), 'On track');
  assert.equal(ok.querySelector('svg').getAttribute('aria-hidden'), 'true');
  assert.equal(text(render(h(StatusPill, { status: 'broken', label: "Doesn't reach" }))), "Doesn't reach");
  assert.match(render(h(StatusPill, { status: 'great' })).firstElementChild.className, /gf-st-watch/);
});

test('StatusKey lists each status with its meaning, and ProcessMap shows the same key', () => {
  const key = render(h(StatusKey, { labels: { ok: { label: 'Always current', meaning: 'Gets the newest version.' } } })).firstElementChild;
  assert.equal(key.tagName, 'UL');
  assert.equal(key.getAttribute('aria-label'), 'Status key');
  assert.deepEqual([...key.children].map((li) => li.className), ['gf-status-key__item gf-st-ok', 'gf-status-key__item gf-st-watch', 'gf-status-key__item gf-st-broken']);
  assert.match(text(key.children[0]), /^Always current ?Gets the newest version\./);
  assert.equal(render(h(StatusKey, { statuses: ['broken', 'nope'] })).querySelectorAll('li').length, 1);
  const map = render(h(ProcessMap, { label: 'Flow', columns: [{ id: 'a', title: 'A' }], nodes: [{ id: 'n', column: 'a', title: 'N', status: 'ok' }], links: [], statusLabels: { watch: { label: 'Snapshot copy' } } }));
  assert.match(text(map.querySelector('.gf-status-key')), /Snapshot copy/);
});

test('TimeBadge shows a time, or a countdown that never looks healthy without a time', () => {
  assert.equal(text(render(h(TimeBadge, null, '8:39 AM')).querySelector('.gf-time-badge')), '8:39 AM');
  const soon = render(h(TimeBadge, { variant: 'countdown', hours: 1.52, tone: 'ok' }, 'Morning check')).firstElementChild;
  assert.equal(soon.className, 'gf-countdown gf-st-ok');
  assert.equal(text(soon), 'Morning check in 1h 31m');
  const none = render(h(TimeBadge, { variant: 'countdown' }, 'Weekly digest')).firstElementChild;
  assert.equal(none.className, 'gf-countdown gf-st-watch');
  assert.equal(text(none), 'Weekly digest · Not scheduled');
  assert.match(render(h(TimeBadge, { variant: 'countdown', hours: -2, tone: 'broken' }, 'X')).firstElementChild.className, /gf-st-broken/);
});

test('WhoTag names who acts', () => {
  assert.equal(text(render(h(WhoTag, { tone: 'you' }, 'approve the release'))), 'You: approve the release');
  assert.equal(text(render(h(WhoTag, null, 'opens the pull request'))), 'An agent: opens the pull request');
  assert.equal(text(render(h(WhoTag, { name: 'Builder' }, 'merges'))), 'Builder: merges');
  assert.match(render(h(WhoTag, { tone: 'you' }, 'x')).firstElementChild.className, /gf-who--you/);
});

test('StatTile reads value then label, with a note only on the plain variant', () => {
  const tile = render(h(StatTile, { value: 3, label: 'Behind', tone: 'watch', note: 'hidden' })).firstElementChild;
  assert.equal(tile.className, 'gf-stat gf-stat--tile gf-st-watch');
  assert.equal(text(tile), '3Behind');
  assert.ok(tile.querySelector('.gf-stat__icon svg'));
  const plain = render(h(StatTile, { variant: 'plain', value: '3 of 5', label: 'Up to date', note: 'This week' })).firstElementChild;
  assert.equal(plain.className, 'gf-stat gf-stat--plain');
  assert.equal(plain.querySelector('.gf-stat__icon'), null);
  assert.equal(text(plain.querySelector('.gf-stat__note')), 'This week');
});

test('SectionHeading renders a real heading with an id and level', () => {
  const body = render(h(SectionHeading, { title: 'What runs today?', sub: 'Every task.', id: 'today', level: 3, tone: 'broken' }));
  const heading = body.querySelector('h3');
  assert.equal(heading.id, 'today');
  assert.equal(text(heading), 'What runs today?');
  assert.match(body.firstElementChild.className, /gf-section-heading--broken/);
  assert.equal(text(body.querySelector('p')), 'Every task.');
  assert.ok(render(h(SectionHeading, { title: 'T', level: 9 })).querySelector('h2'));
});

test('SectionNav links only to safe ids and renders nothing without them', () => {
  const nav = render(h(SectionNav, { items: [{ id: 'numbers', label: 'Numbers' }, { id: 'bad id"><script>', label: 'Bad' }, { id: 'step-2', label: 'Steps' }] })).firstElementChild;
  assert.equal(nav.tagName, 'NAV');
  assert.equal(nav.getAttribute('aria-label'), 'Sections');
  assert.deepEqual([...nav.querySelectorAll('a')].map((a) => [a.getAttribute('href'), a.textContent]), [['#numbers', 'Numbers'], ['#step-2', 'Steps']]);
  assert.equal(render(h(SectionNav, { items: [{ id: 'no good', label: 'X' }] })).innerHTML, '');
});

test('StatusCard is named by its title and shows its status in words', () => {
  const card = render(h(StatusCard, { title: 'Nightly copy', tone: 'watch', pill: 'Snapshot copy', facts: [{ value: 1, label: 'Day behind', status: 'watch' }, { value: 4, label: 'Projects' }, { value: 0, label: 'Errors' }, { value: 9, label: 'Too many' }], note: 'Last run', time: '2:00 AM', who: { tone: 'you', text: 'check it' } }, 'Keeps its own copy.')).firstElementChild;
  assert.equal(card.tagName, 'ARTICLE');
  assert.equal(card.className, 'gf-status-card gf-st-watch');
  assert.equal(text(card.ownerDocument.getElementById(card.getAttribute('aria-labelledby'))), 'Nightly copy');
  assert.equal(text(card.querySelector('.gf-status-pill')), 'Snapshot copy');
  assert.equal(card.querySelectorAll('dl > div').length, 3, 'at most three facts');
  assert.equal(text(card.querySelector('dl > div')), 'Day behind1');
  assert.equal(text(card.querySelector('.gf-status-card__note')), 'Last run 2:00 AM');
  assert.equal(text(card.querySelector('.gf-who')), 'You: check it');
  const plain = render(h(StatusCard, { title: 'Archive', pill: true })).firstElementChild;
  assert.equal(plain.className, 'gf-status-card');
  assert.equal(plain.querySelector('.gf-status-pill'), null, 'no pill without a status');
  assert.equal(text(render(h(StatusCard, { title: 'T', tone: 'ok', pill: true })).querySelector('.gf-status-pill')), 'On track');
});

test('StepList is an ordered list whose titles carry the step number and whose step is yours', () => {
  const list = render(h(StepList, { label: 'How a story ships', steps: [{ title: 'Write', when: 'Mondays', actor: 'Helper', tags: [{ icon: 'file', label: 'Handbook' }] }, { title: 'Approve', you: true }] })).firstElementChild;
  assert.equal(list.tagName, 'OL');
  assert.equal(list.getAttribute('role'), 'list');
  assert.equal(list.getAttribute('aria-label'), 'How a story ships');
  const [first, second] = list.children;
  assert.equal(text(first.querySelector('h3')), 'Step 1: Write');
  assert.equal(text(first.querySelector('.gf-time-badge')), 'Mondays');
  assert.deepEqual([...first.querySelectorAll('.gf-steps__tag')].map(text), ['Handbook', 'Helper']);
  assert.equal(text(second.querySelector('h3')), 'Step 2: Approve (your step)');
  assert.match(second.className, /gf-steps__step--you/);
  assert.equal(second.querySelector('.gf-steps__num').getAttribute('aria-hidden'), 'true');
});

test('BarList scales bars to the largest value and writes every value', () => {
  const list = render(h(BarList, { label: 'Open stories', rows: [{ label: 'A', value: 12 }, { label: 'B', value: 3, status: 'broken' }, { label: 'C', value: -5 }, { label: 'D', value: NaN }] })).firstElementChild;
  assert.equal(list.getAttribute('aria-label'), 'Open stories');
  const rows = [...list.children];
  assert.deepEqual(rows.map((r) => r.querySelector('i').style.width), ['100%', '25%', '0%', '0%']);
  assert.deepEqual(rows.map((r) => text(r)), ['A12', 'B3', 'C0', 'D0']);
  assert.match(rows[1].className, /gf-st-broken/);
  assert.equal(rows[0].querySelector('.gf-bars__track').getAttribute('aria-hidden'), 'true');
  assert.equal(render(h(BarList, { label: 'L', max: 24, rows: [{ label: 'A', value: 12 }] })).querySelector('i').style.width, '50%');
});

test('DayTimeline gives every time as text and places markers and now on the axis', () => {
  const day = render(h(DayTimeline, { label: 'When each task runs', now: { day: 1, hour: 13.5 }, lanes: [{ name: 'Morning check', status: 'ok', note: 'Runs fine', times: [[6, 0], [18, 30]] }, { name: 'Odd', status: 'nope', times: [] }] })).firstElementChild;
  assert.equal(day.tagName, 'SECTION');
  assert.equal(day.getAttribute('aria-label'), 'When each task runs');
  const lane = day.querySelector('.gf-day__lane');
  assert.deepEqual([...lane.querySelectorAll('.gf-day__times .gf-time-badge')].map(text), ['6:00 AM', '6:30 PM']);
  assert.deepEqual([...lane.querySelectorAll('.gf-day__dot')].map((d) => [d.style.left, d.textContent]), [['25%', '6AM'], ['77.08333333333334%', '6:30PM']]);
  assert.equal(lane.querySelector('.gf-day__track').getAttribute('aria-hidden'), 'true');
  assert.equal(day.querySelector('.gf-day__now').style.left, '56.25%');
  assert.equal(text(day.querySelector('.gf-day__now')), 'now 1:30 PM');
  assert.equal(text(day.querySelector('p.gf-visually-hidden')), 'It is now 1:30 PM.');
  assert.match(day.querySelectorAll('.gf-day__lane')[1].className, /gf-st-watch/);
  // Without a fixed now the server render has no marker (the clock starts after mount).
  assert.equal(render(h(DayTimeline, { label: 'L', lanes: [] })).querySelector('.gf-day__now'), null);
  assert.equal(render(h(DayTimeline, { label: 'L', lanes: [], now: null })).querySelector('.gf-day__now'), null);
});

test('DayRail lists every event with its time as text, places blocks by hour and marks now', () => {
  const rail = render(h(DayRail, { label: "Today's calendar", now: { day: 1, hour: 13.5 }, events: [
    { title: 'Recap', start: 15, tone: 'agent' },
    { title: 'Client call', start: 10, end: 11, href: 'https://example.com/e' },
    { title: 'Due', start: 17, tone: 'nope' },
  ] })).firstElementChild;
  assert.equal(rail.tagName, 'SECTION');
  assert.equal(rail.getAttribute('aria-label'), "Today's calendar");
  const items = [...rail.querySelectorAll('.gf-rail__event')];
  assert.deepEqual(items.map(text), ['10:00 AM Client call', '3:00 PM Recap', '5:00 PM Due'], 'sorted by start, time and title as text');
  assert.equal(items[0].style.top, '18.181818181818183%', '10 AM on an 8 AM to 7 PM rail');
  assert.equal(items[0].querySelector('a').getAttribute('href'), 'https://example.com/e');
  assert.match(items[1].className, /gf-rail--agent/);
  assert.match(items[2].className, /gf-rail--ok/, 'unknown tones fall back to ok');
  assert.equal(rail.querySelector('.gf-rail__grid').getAttribute('aria-hidden'), 'true');
  assert.equal(text(rail.querySelector('.gf-rail__now')), 'now 1:30 PM');
  assert.equal(text(rail.querySelector('p.gf-visually-hidden')), 'It is now 1:30 PM.');
  // The range widens to fit early and late events; now outside the range draws no line.
  const wide = render(h(DayRail, { label: 'L', now: { day: 1, hour: 23 }, events: [{ title: 'Early', start: 6.5 }, { title: 'Late', start: 20, end: 21 }] }));
  assert.equal(text(wide.querySelector('.gf-rail__grid span')), '6 AM');
  assert.equal(text([...wide.querySelectorAll('.gf-rail__grid span')].at(-1)), '9 PM');
  assert.equal(wide.querySelector('.gf-rail__now'), null);
  assert.equal(text(render(h(DayRail, { label: 'L', events: [], now: null })).querySelector('.gf-rail__empty')), 'Nothing scheduled today.');
  // Minutes round as a whole, so a time just before the hour never reads :60.
  assert.equal(text(render(h(DayRail, { label: 'L', now: null, events: [{ title: 'Edge', start: 9.9999 }] })).querySelector('time')), '10:00 AM');
});

test('StageBoard reads each count with its stage and tone words, and shows the step', () => {
  const rows = [
    { name: 'Site', sub: 'repo', href: 'https://example.com/p', stages: [{ stage: 'Ready', count: 4 }, { stage: 'On staging', count: 9, tone: 'watch' }], step: { text: 'Release' } },
    { name: 'Wiki', stages: [{ stage: 'Ready', count: null }, { stage: 'On staging', count: 0, tone: 'bogus' }] },
  ];
  const board = render(h(StageBoard, { rows, label: 'Projects by stage' })).firstElementChild;
  assert.equal(board.tagName, 'UL');
  assert.equal(board.getAttribute('aria-label'), 'Projects by stage');
  const [site, wiki] = board.querySelectorAll(':scope > li');
  assert.equal(site.querySelector('.gf-board__cells').getAttribute('aria-label'), 'Site stages');
  assert.deepEqual([...site.querySelectorAll('.gf-board__cell')].map(text), ['4Ready', '9On staging, waiting on you', '!Your step: Release, waiting on you']);
  assert.match(site.querySelectorAll('.gf-board__cell')[1].className, /gf-board--watch/);
  assert.equal(site.querySelector('.gf-board__name a').getAttribute('href'), 'https://example.com/p');
  assert.deepEqual([...wiki.querySelectorAll('.gf-board__cell')].map(text), ['–Ready', '0On staging', '–Your step: None'], 'null count, unknown tone and no step');
  const stuck = render(h(StageBoard, { label: 'B', rows: [{ name: 'X', stages: [], step: { text: 'CI failing', tone: 'broken' } }], toneWords: { broken: 'blocked' } }));
  assert.equal(text(stuck.querySelector('.gf-board__step')), '!Your step: CI failing, blocked');
  assert.equal(render(h(StageBoard, { label: 'B', rows: [{ name: 'X', stages: [] }] })).querySelector('.gf-board__step'), null, 'no step cell when no row has a step');
  assert.equal(text(render(h(StageBoard, { label: 'B', rows: [] }))), 'No active projects.');
});
