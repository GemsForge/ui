// Dashboard cards (GemsForge/ui#151) in jsdom: MeterCard, Recap, QACard, QAGrid and Lanes markup, the
// words each tone shows, safe links, day-first dates and escaping. Layout (390px reflow, contrast) is
// checked in a browser with the verify-ui steps.
import './dom.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { JSDOM } from 'jsdom';
import { Lanes, MeterCard, QACard, QAGrid, Recap, formatDayFirst, meterWords, safeHref } from '@gemsforge/ui';

const require = createRequire(import.meta.url);
const css = readFileSync(require.resolve('@gemsforge/tokens/components.css'), 'utf8');
const render = (el) => new JSDOM(`<body>${renderToString(el)}</body>`).window.document.body;
const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();

test('formatDayFirst puts the day first, and safeHref keeps only http and https', () => {
  assert.equal(formatDayFirst('2026-12-18'), '18 Dec 2026');
  assert.equal(formatDayFirst('2026-01-05T10:00:00Z'), '5 Jan 2026');
  assert.equal(formatDayFirst(new Date(2026, 11, 18)), '18 Dec 2026');
  assert.equal(formatDayFirst('Today'), 'Today', 'words pass through');
  assert.equal(formatDayFirst('2026-13-01'), '2026-13-01', 'not a date passes through');
  assert.equal(safeHref('https://example.com/a'), 'https://example.com/a');
  assert.equal(safeHref(' http://example.com '), 'http://example.com');
  for (const bad of ['javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html,x', '/relative', '//example.com', 'mailto:a@example.com', '', undefined, 42]) assert.equal(safeHref(bad), null, String(bad));
});

test('MeterCard shows used of total, a decorative bar and the state words with an icon and tone', () => {
  const cases = [
    [{ used: 3, total: 5, state: 'ok' }, 'gf-st-ok', '2 slots free', 60],
    [{ used: 4, total: 5, state: 'ok' }, 'gf-st-ok', '1 slot free', 80],
    [{ used: 4, total: 5, state: 'near' }, 'gf-st-watch', 'Near limit: 1 slot left', 80],
    [{ used: 3, total: 5, state: 'near' }, 'gf-st-watch', 'Near limit: 2 slots left', 60],
    [{ used: 5, total: 5, state: 'at' }, 'gf-st-broken', 'At limit: no free slot', 100],
    [{ used: 9, total: 5, state: 'bogus' }, 'gf-st-watch', 'Near limit: 0 slots left', 100],
  ];
  for (const [p, tone, words, pct] of cases) {
    const card = render(h(MeterCard, { name: 'Seats', ...p })).firstElementChild;
    assert.equal(card.tagName, 'ARTICLE');
    assert.ok(card.classList.contains(tone), `${words}: ${tone}`);
    assert.equal(card.getAttribute('aria-labelledby'), card.querySelector('h3').id);
    assert.equal(text(card.querySelector('.gf-meter-card__count')), `${p.used} of ${p.total} used`);
    assert.equal(text(card.querySelector('.gf-meter-card__state')), words);
    assert.ok(card.querySelector('.gf-meter-card__state svg.gf-dash-icon'), 'an icon');
    const bar = card.querySelector('.gf-meter-card__bar');
    assert.equal(bar.getAttribute('aria-hidden'), 'true');
    assert.equal(bar.querySelector('i').style.width, `${pct}%`);
  }
  const custom = render(h(MeterCard, { name: 'Disk', used: 1, total: 4, state: 'ok', unit: 'gigabyte', note: 'Plenty.', headingLevel: 2, density: 'compact' }));
  assert.equal(text(custom.querySelector('.gf-meter-card__state')), '3 gigabytes free');
  assert.equal(text(custom.querySelector('.gf-meter-card__note')), 'Plenty.');
  assert.ok(custom.querySelector('h2'));
  assert.ok(custom.querySelector('.gf-meter-card').classList.contains('gf-compact'));
  assert.equal(text(render(h(MeterCard, { name: 'X', used: Number.NaN, total: -1, state: 'ok' })).querySelector('.gf-meter-card__count')), '0 of 0 used');
  assert.equal(meterWords('at', 1, 1, 'seat'), 'At limit: no free seat');
});

test('Recap has three columns with counts, safe links, day-first dates and "None." when empty', () => {
  const body = render(h(Recap, {
    label: 'This week',
    done: [{ lead: 'Shipped search', link: 'https://example.com/pull/12', date: '2026-12-16' }, { lead: 'Moved photos' }],
    blocked: [{ lead: '<b>Font</b> licence', link: 'javascript:alert(1)', date: '2026-12-15' }],
  }));
  const section = body.querySelector('section.gf-recap');
  assert.equal(section.getAttribute('aria-label'), 'This week');
  const cols = [...section.querySelectorAll('.gf-recap__col')];
  assert.deepEqual(cols.map((c) => c.className), ['gf-recap__col gf-st-ok', 'gf-recap__col gf-st-broken', 'gf-recap__col gf-st-watch']);
  assert.deepEqual(cols.map((c) => text(c.querySelector('h3'))), ['Done 2', 'Blocked 1', 'Follow-ups 0']);
  assert.ok(cols.every((c) => c.querySelector('h3 svg.gf-dash-icon')), 'every heading has an icon');
  const link = cols[0].querySelector('a');
  assert.equal(link.getAttribute('href'), 'https://example.com/pull/12');
  assert.equal(text(link), 'Shipped search');
  const time = cols[0].querySelector('time');
  assert.equal(time.getAttribute('datetime'), '2026-12-16');
  assert.equal(text(time), '16 Dec 2026');
  assert.equal(cols[1].querySelector('a'), null, 'a javascript: link is not rendered as a link');
  assert.equal(text(cols[1].querySelector('.gf-recap__item span')), '<b>Font</b> licence', 'text is escaped');
  assert.equal(cols[1].querySelector('b'), null);
  assert.equal(text(cols[2].querySelector('.gf-recap__empty')), 'None.');
  const custom = render(h(Recap, { titles: { followUps: 'Next' }, empty: 'Nothing.', headingLevel: 2, density: 'compact' }));
  assert.deepEqual([...custom.querySelectorAll('h2')].map(text), ['Done 0', 'Blocked 0', 'Next 0']);
  assert.equal(custom.querySelectorAll('.gf-recap__empty').length, 3);
  assert.ok(custom.querySelector('.gf-recap').classList.contains('gf-compact'));
});

test('QACard is one link with an icon, "Q<n>", a tone word and a source; an unsafe href gives a plain card', () => {
  const card = render(h(QACard, { n: 3, question: 'Can we use the font?', answer: 'Not yet.', tone: 'flag', source: 'Fonts slot', href: 'https://example.com/issues/9' })).firstElementChild;
  assert.equal(card.tagName, 'A');
  assert.equal(card.getAttribute('href'), 'https://example.com/issues/9');
  assert.ok(card.classList.contains('gf-st-broken'));
  assert.equal(card.querySelectorAll('a').length, 0, 'no link inside the link');
  assert.ok(card.querySelector('.gf-qa-card__head svg.gf-dash-icon'));
  assert.equal(text(card.querySelector('.gf-qa-card__n')), 'Q3');
  assert.equal(text(card.querySelector('.gf-qa-card__word')), 'Flagged');
  assert.equal(text(card.querySelector('.gf-qa-card__source')), 'Source: Fonts slot');
  assert.equal(card.hasAttribute('aria-labelledby'), false, 'the link is named by its visible text');
  assert.equal(text(card), 'Q3 Flagged Can we use the font? Not yet. Source: Fonts slot');
  const words = ['ok', 'todo', 'flag', 'bogus'].map((tone) => {
    const c = render(h(QACard, { n: 1, question: 'Q', answer: 'A', tone })).firstElementChild;
    return [c.className.split(' ')[1], text(c.querySelector('.gf-qa-card__word'))];
  });
  assert.deepEqual(words, [['gf-st-ok', 'Answered'], ['gf-st-watch', 'To do'], ['gf-st-broken', 'Flagged'], ['gf-st-watch', 'To do']]);
  const plain = render(h(QACard, { n: 2, question: 'Q', answer: 'A', href: 'javascript:alert(1)' })).firstElementChild;
  assert.equal(plain.tagName, 'ARTICLE', 'an unsafe href is not a link');
  const [nId, qId] = plain.getAttribute('aria-labelledby').split(' ');
  assert.equal(text(plain.querySelector(`[id="${nId}"]`)), 'Q2');
  assert.equal(text(plain.querySelector(`[id="${qId}"]`)), 'Q');
  assert.equal(render(h(QACard, { n: 2, question: 'Q', answer: 'A' })).querySelector('.gf-qa-card__source'), null);
});

test('QAGrid lists the cards in a named list, with an empty state', () => {
  const body = render(h(QAGrid, { label: 'Questions', density: 'compact', items: [{ n: 1, question: 'A?', answer: 'Yes.', tone: 'ok', href: 'https://example.com' }, { n: 2, question: 'B?', answer: 'Open.' }] }));
  const ul = body.querySelector('ul.gf-qa-grid');
  assert.equal(ul.getAttribute('aria-label'), 'Questions');
  assert.ok(ul.classList.contains('gf-compact'));
  assert.deepEqual([...ul.children].map((li) => li.firstElementChild.tagName), ['A', 'ARTICLE']);
  assert.equal(text(render(h(QAGrid, { label: 'Q', items: [] }))), 'No questions yet.');
});

test('Lanes shows one row per lane with a repo line and steps joined by hidden arrows, words and safe links', () => {
  const body = render(h(Lanes, { label: 'Changes in flight', items: [
    { lane: 'Search', repo: 'example/recipes', steps: [
      { caption: 'staging', text: 'Merged', link: 'https://example.com/pull/12', tone: 'ok', word: 'Merged' },
      { caption: 'release', text: 'Open', link: 'javascript:alert(1)', tone: 'watch' },
      { caption: 'production', text: 'Not yet' },
      { caption: 'later', text: 'Idea', tone: 'neutral' },
    ] },
    { lane: 'Fonts', steps: [{ caption: 'staging', text: 'Failed', tone: 'bogus' }] },
  ] }));
  const ul = body.querySelector('ul.gf-lanes');
  assert.equal(ul.getAttribute('aria-label'), 'Changes in flight');
  const rows = [...ul.querySelectorAll('.gf-lanes__row')];
  assert.equal(rows.length, 2);
  assert.equal(text(rows[0].querySelector('h3.gf-lanes__name')), 'Search');
  assert.equal(text(rows[0].querySelector('.gf-lanes__repo')), 'example/recipes');
  assert.equal(rows[1].querySelector('.gf-lanes__repo'), null);
  const steps = rows[0].querySelector('ol.gf-lanes__steps');
  assert.equal(steps.getAttribute('aria-labelledby'), rows[0].querySelector('h3').id);
  const lis = [...steps.children];
  assert.deepEqual(lis.map((li) => li.className), ['gf-lanes__step gf-st-ok', 'gf-lanes__step gf-st-watch', 'gf-lanes__step gf-st-neutral', 'gf-lanes__step gf-st-neutral']);
  assert.deepEqual(lis.map((li) => !!li.querySelector('.gf-lanes__arrow[aria-hidden="true"]')), [false, true, true, true]);
  assert.deepEqual(lis.map((li) => text(li.querySelector('.gf-lanes__caption'))), ['staging', 'release', 'production', 'later']);
  assert.equal(lis[0].querySelector('a').getAttribute('href'), 'https://example.com/pull/12');
  assert.equal(lis[1].querySelector('a'), null, 'a javascript: link is not rendered');
  assert.deepEqual(lis.map((li) => li.querySelector('.gf-lanes__word') && text(li.querySelector('.gf-lanes__word'))), ['Merged', 'Needs a look', null, 'Proposed'], 'no tone, no word');
  assert.ok(lis[0].querySelector('.gf-lanes__word svg.gf-dash-icon'), 'a toned step shows an icon');
  assert.ok(rows[1].querySelector('.gf-lanes__step').classList.contains('gf-st-watch'), 'an unknown tone reads as watch');
  assert.equal(text(render(h(Lanes, { label: 'L', items: [] }))), 'Nothing in flight.');
  assert.ok(render(h(Lanes, { label: 'L', density: 'compact', items: [{ lane: 'A', steps: [] }] })).querySelector('.gf-lanes').classList.contains('gf-compact'));
});

test('the card styles use tokens only, wrap lanes without sideways scroll and keep 44px card targets outside compact', () => {
  const start = css.indexOf('/* ---------- Dashboard cards (GemsForge/ui#151)');
  assert.ok(start > 0);
  const block = css.slice(start);
  const rules = block.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(rules, /#[0-9a-fA-F]{3,8}\b/, 'no raw hex');
  assert.doesNotMatch(rules, /rgba?\(|hsla?\(/, 'no raw colours');
  const rule = (sel) => block.slice(block.indexOf(sel), block.indexOf('}', block.indexOf(sel)));
  assert.match(rule('.gf-lanes__steps {'), /flex-wrap: wrap/);
  assert.doesNotMatch(block, /\.gf-lanes[^{]*\{[^}]*overflow-x/, 'lanes never scroll sideways');
  assert.match(rule('.gf-qa-card {'), /min-height: var\(--target-min\)/);
  assert.match(rule('.gf-meter-card {'), /border: 2px var\(--gf-st-line, solid\) var\(--gf-st, var\(--line\)\)/);
  assert.match(rule('.gf-recap__col {'), /border-top: 4px var\(--gf-st-line\) var\(--gf-st\)/);
  assert.match(rule('a.gf-qa-card:focus-visible {'), /outline: var\(--focus-width\) solid var\(--focus\)/);
});
