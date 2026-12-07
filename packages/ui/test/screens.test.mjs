// Screen contracts (GemsForge/ui#16): the template registry matches the library, the reference screen is
// valid, every rule rejects what it should, contracts sit next to their stories with one story per state,
// and `npm run check` runs the checker (so CI does).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as main from '@gemsforge/ui';
import * as forms from '@gemsforge/ui/forms';
import { SCREEN_STATES, STATE_STORIES, checkScreens, componentContracts, templates, validateScreen } from '@gemsforge/ui/screens';
import shipped from '@gemsforge/ui/screens/templates.json' with { type: 'json' };

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const contractsDir = here('../contracts/');
const screensDir = here('../stories/screens/');
const registry = templates();
const ctx = { components: componentContracts(contractsDir), registry };
const reference = JSON.parse(readFileSync(join(screensDir, 'EntriesDashboard.screen.json'), 'utf8'));
const clone = () => structuredClone(reference);
const errorsOf = (screen) => validateScreen(screen, ctx);
const expectError = (screen, pattern) => {
  const errors = errorsOf(screen);
  assert.ok(errors.some((e) => pattern.test(e)), `expected ${pattern}, got ${JSON.stringify(errors)}`);
};

test('the template registry names real library exports, and AppShell regions are its contract slots', () => {
  assert.deepEqual(registry, shipped);
  for (const t of registry.templates) assert.equal(typeof main[t.name], 'function', `${t.name} is exported`);
  for (const p of registry.parts) assert.equal(typeof (p.from === '@gemsforge/ui' ? main : forms)[p.name], 'function', `${p.name} is exported from ${p.from}`);
  const slots = JSON.parse(readFileSync(join(contractsDir, 'AppShell.contract.json'), 'utf8')).slots.map((s) => s.name);
  for (const r of registry.templates.find((t) => t.name === 'AppShell').regions) assert.ok(slots.includes(r.name), r.name);
  for (const t of registry.templates) assert.ok(['frame', 'in-frame', 'page'].includes(t.kind), t.name);
});

test('the reference screen is valid, and the repository check passes', () => {
  assert.deepEqual(errorsOf(reference), []);
  assert.deepEqual(checkScreens({ screensDir, contractsDir }), []);
});

test('components are named by their library name, with real options and props', () => {
  let s = clone();
  s.regions.actions.components[0].component = 'FancyButton';
  expectError(s, /"FancyButton" is not a library component/);
  s = clone();
  s.regions.actions.components[0].variant = 'glass';
  expectError(s, /Button variant "glass" is not one of solid, outline, ghost/);
  s = clone();
  s.regions.metrics.components[0].tone = 'danger';
  expectError(s, /Card tone "danger" is not one of neutral/);
  s = clone();
  s.regions.content.components[0].props = { heading: 'Recent' };
  expectError(s, /Card has no prop "heading"/);
  s = clone();
  s.regions.content.components = [{ component: 'SignInForm', variant: 'solid' }];
  expectError(s, /SignInForm has no contract, so it has no variant/);
});

test('regions belong to the template, and required ones are filled', () => {
  let s = clone();
  s.regions.sidebar = { content: 'More' };
  expectError(s, /DashboardLayout has no region "sidebar"/);
  s = clone();
  delete s.regions.content;
  expectError(s, /DashboardLayout needs its "content" region/);
  s = clone();
  s.regions.title = {};
  expectError(s, /regions\.title needs "content" \(text\) or "components"/);
  s = clone();
  delete s.frame.regions.nav;
  expectError(s, /frame\.regions: AppShell needs its "nav" region/);
});

test('frames: in-frame templates need AppShell, whole pages refuse one', () => {
  let s = clone();
  delete s.frame;
  expectError(s, /DashboardLayout goes inside a frame/);
  s = clone();
  s.template = 'AuthLayout';
  s.regions = { brand: { content: 'Logbook' }, title: { content: 'Sign in' }, content: { components: [{ component: 'SignInForm' }] } };
  for (const state of SCREEN_STATES) delete s.states[state].regions;
  expectError(s, /AuthLayout is a whole page: remove "frame"/);
  delete s.frame;
  assert.deepEqual(errorsOf(s), []);
  s.template = 'AppShell';
  expectError(s, /AppShell is a frame/);
});

test('all four states are described, and a state can only replace real regions', () => {
  let s = clone();
  delete s.states.empty;
  expectError(s, /states\.empty needs a "description"/);
  s = clone();
  s.states.offline = { description: 'No network' };
  expectError(s, /states\.offline: not a screen state/);
  s = clone();
  s.states.error.regions.footer = { content: 'x' };
  expectError(s, /states\.error\.regions\.footer: DashboardLayout has no region "footer"/);
});

test('breakpoints say what happens on a phone and from 900px, narrow to wide', () => {
  let s = clone();
  s.breakpoints = [{ at: 'base', description: 'Stacked.' }];
  expectError(s, /breakpoints must include "md"/);
  s = clone();
  s.breakpoints.reverse();
  expectError(s, /narrow to wide/);
  s = clone();
  s.breakpoints.push({ at: 'xl', description: 'Wide.' });
  expectError(s, /breakpoints\[2\] needs "at"/);
});

test('a contract sits next to its story, and the story shows every state', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gf-screens-'));
  try {
    writeFileSync(join(dir, 'EntriesDashboard.screen.json'), JSON.stringify(reference));
    assert.match(checkScreens({ screensDir: dir, contractsDir }).join('\n'), /no story next to it; add EntriesDashboard\.stories\.tsx/);
    writeFileSync(join(dir, 'EntriesDashboard.stories.tsx'), 'export const LoadingState = {};\nexport const SuccessState = {};\n');
    const errors = checkScreens({ screensDir: dir, contractsDir }).join('\n');
    assert.match(errors, new RegExp(`export a ${STATE_STORIES.empty} story for the empty state`));
    assert.match(errors, new RegExp(`export a ${STATE_STORIES.error} story for the error state`));
    writeFileSync(join(dir, 'Orphan.stories.tsx'), '');
    assert.match(checkScreens({ screensDir: dir, contractsDir }).join('\n'), /Orphan\.stories\.tsx: a screen story needs its contract, Orphan\.screen\.json/);
    writeFileSync(join(dir, 'Wrong.screen.json'), JSON.stringify(reference));
    writeFileSync(join(dir, 'Wrong.stories.tsx'), Object.values(STATE_STORIES).map((n) => `export const ${n} = {};`).join('\n'));
    assert.match(checkScreens({ screensDir: dir, contractsDir }).join('\n'), /Wrong\.screen\.json: file name must be EntriesDashboard\.screen\.json/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('npm run check runs the screen checker, so CI validates every screen contract', () => {
  const pkg = JSON.parse(readFileSync(here('../package.json'), 'utf8'));
  assert.match(pkg.scripts.check, /node scripts\/check-screens\.mjs/);
  assert.ok(pkg.files.includes('screens'), 'the registry ships with the package');
});
