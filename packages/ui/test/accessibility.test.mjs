// Accessibility checklist (GemsForge/ui#11): the checklist covers the story's topics and WCAG 2.2 AA,
// every contract links its items, the docs list every item, every component is in a catalog story, and
// CI runs axe on every story.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { checklist, loadContracts, resolveContract, validateContract } from '@gemsforge/ui/contracts';
import shipped from '@gemsforge/ui/accessibility/checklist.json' with { type: 'json' };
import { stories } from '../catalog/stories.mjs';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const contracts = loadContracts(new URL('../contracts/', import.meta.url).pathname);
const items = checklist();
const ids = items.map((i) => i.id);

test('the checklist covers every topic the story names, as WCAG 2.2 AA items', () => {
  assert.equal(shipped.standard, 'WCAG 2.2 AA');
  assert.deepEqual(items, shipped.items);
  for (const id of ['contrast', 'keyboard', 'focus-visible', 'labels', 'errors', 'target-size', 'reduced-motion', 'names']) assert.ok(ids.includes(id), id);
  assert.equal(new Set(ids).size, ids.length, 'unique ids');
  for (const item of items) {
    assert.ok(item.title && item.rule && item.how, item.id);
    assert.ok(item.wcag.length > 0 && item.wcag.every((sc) => /^\d\.\d\.\d+$/.test(sc)), `${item.id} names WCAG success criteria`);
    assert.ok(['automated', 'manual'].includes(item.check), item.id);
  }
});

test('every contract links the checklist items it satisfies', () => {
  const bases = new Map([...contracts.values()].filter((c) => c.contract.layer === 'base').map((c) => [c.contract.name, c.contract]));
  for (const { contract } of contracts.values()) {
    const resolved = contract.layer === 'base' ? contract : resolveContract(contract, bases);
    const linked = resolved.accessibility.checklist;
    assert.ok(linked.length > 0, contract.name);
    for (const id of linked) assert.ok(ids.includes(id), `${contract.name}: ${id}`);
    if (resolved.sizes) assert.ok(linked.includes('target-size'), `${contract.name} has sizes`);
  }
  for (const name of ['Button', 'TextField', 'Dialog', 'AppShell', 'ErrorSummary']) assert.ok(contracts.get(name).contract.accessibility.checklist.includes('focus-visible'), name);
  for (const name of ['TextField', 'Field', 'FieldGroup', 'Form', 'ErrorSummary']) assert.ok(contracts.get(name).contract.accessibility.checklist.includes('errors'), name);
});

test('the validator rejects a contract with a missing, unknown or incomplete checklist', () => {
  const button = structuredClone(contracts.get('Button').contract);
  const errorsOf = (c) => validateContract(c).join('\n');
  assert.equal(errorsOf(button), '');
  delete button.accessibility.checklist;
  assert.match(errorsOf(button), /accessibility\.checklist must list the checklist items/);
  button.accessibility.checklist = ['contrast', 'sparkle'];
  assert.match(errorsOf(button), /"sparkle" is not a checklist item/);
  assert.match(errorsOf(button), /must include "target-size": it has sizes/);
  assert.match(errorsOf(button), /must include "reduced-motion": it has motion/);
  assert.match(errorsOf(button), /must include "keyboard": it lists keys/);
});

test('docs/accessibility.md lists every item and documents the manual pass', () => {
  const doc = read('../docs/accessibility.md');
  for (const item of items) {
    assert.ok(doc.includes(`\`${item.id}\``), `doc lists ${item.id}`);
    for (const sc of item.wcag) assert.ok(doc.includes(sc), `doc names ${sc} for ${item.id}`);
  }
  assert.match(doc, /## Manual keyboard pass/);
  assert.match(doc, /## Manual screen reader pass/);
  assert.match(doc, /## Record/);
});

test('every component is in a catalog story, and every story renders', () => {
  const covered = new Set(stories.flatMap((s) => s.components));
  for (const name of contracts.keys()) assert.ok(covered.has(name), `${name} is in a catalog story`);
  assert.equal(new Set(stories.map((s) => s.name)).size, stories.length);
  for (const story of stories) assert.ok(renderToStaticMarkup(story.render()).length > 100, story.name);
});

test('CI runs axe on every catalog story and the token catalog', () => {
  const workflow = read('../../../.github/workflows/test.yml');
  assert.match(workflow, /accessibility:/);
  assert.match(workflow, /npm i --no-save playwright axe-core/);
  assert.match(workflow, /npm run smoke -w @gemsforge\/ui/);
  assert.match(workflow, /npm run smoke -w @gemsforge\/tokens/);
  assert.doesNotMatch(read('../scripts/smoke.mjs'), /stories\.filter\(\(s\) => s\./, 'no story is skipped by default');
});
