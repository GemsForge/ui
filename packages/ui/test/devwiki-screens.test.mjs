// devwiki wireframes (GemsForge/ui#17): the learning screens the story lists each have a valid screen
// contract, desktop and phone stories, and the Wireframe theme; they keep devwiki's signature elements and
// avoid the brief's never-list (dev-wiki-api design/DESIGN-BRIEF.md §2, §6, §7).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATE_STORIES, checkScreens } from '@gemsforge/ui/screens';

const dir = fileURLToPath(new URL('../stories/screens/devwiki/', import.meta.url));
const contractsDir = fileURLToPath(new URL('../contracts/', import.meta.url));
const read = (f) => readFileSync(join(dir, f), 'utf8');
const screen = (name) => JSON.parse(read(`${name}.screen.json`));
const SCREENS = ['Onboarding', 'SystemMap', 'Deck', 'PlaceItCheck', 'MatchCheck', 'Collection', 'Settings'];

test('every learning screen in the story has a contract, and they all pass the check', () => {
  const names = readdirSync(dir).filter((f) => f.endsWith('.screen.json')).map((f) => f.replace('.screen.json', '')).sort();
  assert.deepEqual(names, [...SCREENS].sort());
  assert.deepEqual(checkScreens({ screensDir: dir, contractsDir }), []);
});

for (const name of SCREENS) {
  test(`${name}: desktop and phone stories, every state, in the Wireframe theme`, () => {
    const source = read(`${name}.stories.tsx`);
    assert.match(source, /globals: wireframe/, 'the meta sets the Wireframe theme');
    for (const story of Object.values(STATE_STORIES)) assert.match(source, new RegExp(`export const ${story}: Story`));
    assert.match(source, /export const SuccessStateMobile: Story = \{ globals: phone/, 'a phone story');
    assert.match(source, new RegExp(`title: 'Screens/devwiki/${name}'`));
  });
}

test('the signature elements lead: the schematic on the map, the collectible card in the deck and collection', () => {
  assert.match(JSON.stringify(screen('SystemMap').regions.content), /schematic/i);
  assert.match(JSON.stringify(screen('Deck').regions.content), /collectible card/i);
  assert.match(JSON.stringify(screen('Collection').regions.content), /newest card .*leads/i);
  assert.match(read('shared.tsx'), /role="region" aria-label="System schematic" tabIndex=\{0\}/, 'the schematic pans on a phone and is reachable by keyboard');
});

test('the never-list: no stat tiles, no same-size grids outside the collection, no code on a card front', () => {
  for (const name of SCREENS) {
    const s = screen(name);
    assert.equal(s.regions.metrics, undefined, `${name} has no metrics row (dashboard chrome)`);
    if (s.template === 'DashboardLayout') assert.equal(name, 'Collection', 'only the collection is a grid');
  }
  for (const name of ['SystemMap', 'Deck', 'PlaceItCheck', 'MatchCheck']) assert.equal(screen(name).template, 'FocusLayout', `${name} is one main object with a rail`);
  assert.doesNotMatch(read('Deck.stories.tsx'), /<code>/, 'the card front never shows code');
});

test('Peek: shown in the deck, and the workspace stack changes only in settings', () => {
  assert.match(JSON.stringify(screen('Deck').regions.actions), /Peek/);
  assert.match(JSON.stringify(screen('Settings').regions.content), /Only show my stack/);
  for (const name of SCREENS.filter((n) => n !== 'Settings' && n !== 'Onboarding')) {
    assert.doesNotMatch(JSON.stringify(screen(name)), /Change stack/, `${name} doesn't change the workspace stack`);
  }
});

// #18: the approved wireframes become the production screens by switching theme, not components.
test('the devwiki theme ships in @gemsforge/tokens as a product theme with its decided colours and heading font', async () => {
  const { default: tokens } = await import('@gemsforge/tokens/tokens.json', { with: { type: 'json' } });
  const t = tokens.themes.devwiki;
  assert.equal(t.kind, 'product');
  assert.deepEqual(tokens.slots.product.devwiki.themes, ['devwiki']);
  assert.match(t.fonts.heading, /^'Bricolage Grotesque'/);
  // P1 from the devwiki brief: near-white mist page, forest primary, night inverse surface.
  assert.equal(t.modes.light.bg, '#FAFCFB');
  assert.equal(t.modes.light.accent, '#1F4D3A');
  assert.equal(t.modes.light.dark, '#102A20');
  assert.equal(t.modes.dark.bg, '#0E1A15');
  assert.ok(!/F5F0E6|FAF6EE|linen|beige/i.test(JSON.stringify(t.modes)), 'never a warm beige or linen page');
});

for (const name of SCREENS) {
  test(`${name}: the production stories reuse the approved success state and change only the theme`, () => {
    const source = read(`${name}.stories.tsx`);
    assert.match(source, /export const Production: Story = \{ \.\.\.SuccessState, globals: devwiki \};/);
    assert.match(source, /export const ProductionMobile: Story = \{ \.\.\.SuccessState, globals: \{ \.\.\.devwiki, \.\.\.phone \} \};/);
  });
}

test('the stand-ins follow the brief: four rarities only, and the logo keeps its "d." mark', () => {
  assert.match(read('shared.tsx'), /export type Rarity = 'Common' \| 'Rare' \| 'Epic' \| 'Legendary';/);
  for (const name of SCREENS) assert.doesNotMatch(read(`${name}.stories.tsx`) + JSON.stringify(screen(name)), /Uncommon/);
  assert.match(read('shared.tsx'), /aria-hidden="true"[^>]*>d\.<\/span>/);
});

test('the differences from the devwiki brief are recorded as fixed or accepted', () => {
  const doc = readFileSync(fileURLToPath(new URL('../docs/devwiki-production.md', import.meta.url)), 'utf8');
  const rows = doc.split('\n').filter((l) => /^\| \d+ \|/.test(l));
  assert.ok(rows.length >= 5);
  for (const row of rows) assert.match(row, /\*\*(Fixed|Accepted)/, row);
});
