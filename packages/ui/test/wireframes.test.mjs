// Wireframes (GemsForge/ui#62): Storybook is the wireframe tool. Every wireframe in stories/screens/wireframes/
// has a valid screen contract, a story per state plus a phone story, sits in the Wireframes section and opens
// in the Wireframe theme without the toolbar. The guide is linked from the catalog doc.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATE_STORIES, checkScreens } from '@gemsforge/ui/screens';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const dir = here('../stories/screens/wireframes/');
const contractsDir = here('../contracts/');
const read = (f) => readFileSync(join(dir, f), 'utf8');
const stories = readdirSync(dir).filter((f) => f.endsWith('.stories.tsx')).map((f) => f.replace('.stories.tsx', ''));

test('the shared helper names the Wireframe theme', () => {
  const helper = readFileSync(here('../stories/wireframes.ts'), 'utf8');
  assert.match(helper, /export const wireframe = \{ theme: 'wireframe' \} as const;/);
});

test('the Wireframe theme exists in light and dark', async () => {
  const { default: tokens } = await import('@gemsforge/tokens/tokens.json', { with: { type: 'json' } });
  assert.deepEqual(Object.keys(tokens.themes.wireframe.modes).sort(), ['dark', 'light']);
});

test('there is at least the starter wireframe, and every wireframe contract passes the check', () => {
  assert.ok(stories.includes('WireframeStarter'));
  assert.deepEqual(checkScreens({ screensDir: dir, contractsDir }), []);
});

for (const name of stories) {
  test(`${name}: a screen contract, the Wireframes section, every state and a phone story`, () => {
    assert.ok(existsSync(join(dir, `${name}.screen.json`)), `${name}.screen.json next to the story`);
    const source = read(`${name}.stories.tsx`);
    assert.match(source, new RegExp(`const meta = \\{ title: 'Wireframes/${name}', tags: \\['wireframe'\\], parameters: \\{ layout: 'fullscreen' \\}, globals: wireframe \\}`), 'the Wireframes section, opening in the Wireframe theme');
    for (const story of Object.values(STATE_STORIES)) assert.match(source, new RegExp(`export const ${story}: Story`));
    assert.match(source, /export const SuccessStateMobile: Story = \{ globals: phone/, 'a phone story');
  });
}

test('the guide exists and the catalog doc links to it', () => {
  assert.ok(existsSync(here('../docs/wireframes.md')));
  assert.match(readFileSync(here('../docs/catalog.md'), 'utf8'), /\]\(wireframes\.md\)/);
});
