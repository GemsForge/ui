// The default screen look (GemsForge/ui#301) on the built package: NextUp, FlowMap, ItemLabel, KindIcon, Initials,
// AppLogo, and the strong StatusTable and solid StatusPill. Colors in every theme are checked by axe in the catalog smoke.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { JSDOM } from 'jsdom';
import { AppLogo, FlowMap, Initials, initialsOf, ItemLabel, KindIcon, NextUp, StatusPill, StatusTable, WorkBoard } from '@gemsforge/ui';

const render = (el) => new JSDOM(renderToStaticMarkup(el)).window.document.body;
const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();

test('NextUp is a region named by its heading, with one action and worded counts', () => {
  const body = render(h(NextUp, { title: '2 clients need you', action: h('a', { href: '#x' }, 'Call'), counts: [{ value: 3, label: 'Waiting', status: 'watch' }, { value: 5, label: 'Done' }] }, 'Start here.'));
  const region = body.querySelector('section');
  const heading = body.querySelector('h2');
  assert.equal(region.getAttribute('aria-labelledby'), heading.id);
  assert.equal(text(heading), '2 clients need you');
  assert.deepEqual([...body.querySelectorAll('li')].map(text), ['3 Waiting', '5 Done']);
  assert.match(body.querySelector('li .gf-status-pill').className, /gf-st-watch/);
  assert.equal(render(h(NextUp, { title: 'Nothing', headingLevel: 9 })).querySelector('ul, p, a'), null, 'nothing empty is drawn');
});

test('FlowMap reads each step, in order, with who does it', () => {
  const body = render(h(FlowMap, { label: 'How it works', steps: [{ title: 'Papers come in', icon: 'folder', who: 'Client' }, { title: 'You check', icon: 'eye', who: 'You', you: true }] }));
  const list = body.querySelector('ol');
  assert.equal(list.getAttribute('aria-label'), 'How it works');
  assert.deepEqual([...list.children].map(text), ['Step 1: Papers come inDone by: Client', 'Step 2: You checkDone by: You']);
  assert.equal(body.querySelectorAll('.gf-flow-map__who--you').length, 1);
});

test('Initials come from the first and last word and read as the full name', () => {
  assert.deepEqual(['Jordan Ellis', 'Ana Maria de Torres', 'Cher', '  ', 'élan vital'].map(initialsOf), ['JE', 'AT', 'C', '?', 'ÉV']);
  const badge = render(h(Initials, { name: 'Jordan Ellis' })).firstElementChild;
  assert.deepEqual([badge.getAttribute('role'), badge.getAttribute('aria-label')], ['img', 'Jordan Ellis']);
  assert.equal(text(render(h(ItemLabel, { note: 'Call back' }, 'Jordan Ellis'))), 'Jordan Ellis, Call back');
  const icon = render(h(KindIcon, { icon: 'file', color: 'constructor' })).firstElementChild;
  assert.equal(icon.className, 'gf-kind-icon gf-kind-gray', 'an unknown color is gray');
  assert.equal(icon.getAttribute('aria-hidden'), 'true');
});

test('AppLogo is a logo or a word, never both', () => {
  const known = render(h(AppLogo, { app: 'google-drive' })).firstElementChild;
  assert.deepEqual([text(known), known.getAttribute('aria-label'), known.title], ['', 'Google Drive', 'Google Drive']);
  assert.ok(known.querySelector('path[fill^="#"]'));
  for (const app of ['Front desk', 'toString']) {
    const other = render(h(AppLogo, { app }));
    assert.equal(text(other), app);
    assert.equal(other.querySelector('svg'), null);
  }
});

test('the strong table and solid pill are opt-in, and a finished row still says so in words', () => {
  const props = { caption: 'Work', rowHeader: 'Client', columns: [{ label: 'Status' }], rows: [{ header: 'A', tone: 'broken', done: true, word: 'Finished', cells: [{ value: 'Done', pill: 'neutral' }] }] };
  const strong = render(h(StatusTable, { ...props, emphasis: 'strong' }));
  assert.ok(strong.querySelector('.gf-status-table-set--strong'));
  const row = strong.querySelector('tbody tr');
  assert.equal(row.className, 'gf-status-table__row gf-st-neutral gf-status-table__row--done', 'finished wins over the tone');
  assert.equal(text(row), 'A, FinishedDone');
  assert.equal(render(h(StatusTable, props)).querySelector('.gf-status-table-set--strong'), null);
  assert.equal(render(h(StatusPill, { status: 'ok' })).firstElementChild.className.includes('solid'), false);
  const path = (icon) => render(h(StatusPill, { status: 'broken', icon })).querySelector('svg').innerHTML;
  assert.notEqual(path('clock'), path(undefined), 'a page can pick the icon');
  assert.ok(render(h(StatusPill, { status: 'ok', fill: 'solid' })).querySelector('.gf-status-pill--solid svg'), 'the icon stays');
});

test('a grouped table and its board take the same data', () => {
  const data = { columns: [{ label: 'Status' }, { label: 'Due' }], groups: [{ name: 'Needs you', tone: 'broken', rows: [{ header: 'A', tone: 'broken', cells: [{ value: 'Late', pill: 'broken' }, 'Jan 4'] }] }, { name: 'Done', rows: [] }] };
  const table = render(h(StatusTable, { caption: 'Work', rowHeader: 'Client', emphasis: 'strong', ...data }));
  assert.deepEqual([...table.querySelectorAll('.gf-status-table__group')].map((r) => r.className), ['gf-status-table__group gf-st-broken'], 'an empty group is left out');
  assert.ok(table.querySelector('.gf-status-table__group .gf-status-pill.gf-st-broken'), 'the group name is the status label');
  assert.equal(table.querySelector('.gf-status-pill svg'), null, 'a strong label is a word with no icon');
  assert.equal(text(table.querySelector('tbody tr:nth-child(2) th')), 'A, Needs you', 'the row reads its group, not a second word');
  const board = render(h(WorkBoard, { label: 'Work', ...data }));
  assert.equal(board.firstElementChild.getAttribute('aria-label'), 'Work');
  const columns = [...board.querySelectorAll('section')];
  assert.deepEqual(columns.map((s) => text(board.querySelector(`[id="${s.getAttribute('aria-labelledby')}"]`))), ['Needs you 1', 'Done 0']);
  assert.deepEqual([...columns[0].querySelectorAll('dl > div')].map(text), ['StatusLate', 'DueJan 4']);
  assert.equal(columns[0].querySelectorAll('dt')[0].className, 'gf-visually-hidden', 'a pill needs no visible label');
  assert.equal(columns[0].querySelectorAll('dt')[1].className, '');
  assert.equal(board.querySelector('.gf-status-pill svg'), null);
  const quiet = render(h(WorkBoard, { label: 'Work', ...data, columns: [{ label: 'Status' }, { label: 'Due', cardLabel: false }] }));
  assert.equal(quiet.querySelectorAll('dt')[1].className, 'gf-visually-hidden', 'a column can hide its label on a card');
  assert.equal(text(columns[1].querySelector('p')), 'Nothing here.');
});
