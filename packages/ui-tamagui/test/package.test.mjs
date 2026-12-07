// @gemsforge/ui-tamagui (GemsForge/ui#14): the GemsForgeAPI Console package, moved here with a provenance
// note. Tamagui, React and Day.js stay peers so an app and the package share one runtime copy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json'));

test('the package exports its TypeScript source and keeps the runtime as peers', () => {
  assert.equal(pkg.name, '@gemsforge/ui-tamagui');
  assert.equal(pkg.private, true, 'private until the owner decides to publish');
  assert.deepEqual(pkg.exports['.'], { types: './src/index.ts', import: './src/index.ts' });
  for (const peer of ['tamagui', '@tamagui/config', 'react', 'react-dom', 'dayjs']) assert.ok(pkg.peerDependencies[peer], peer);
  assert.equal(pkg.dependencies['@gemsforge/tokens'], JSON.parse(read('../tokens/package.json')).version);
});

test('the moved components and their tests are all here', () => {
  const ui = readdirSync(new URL('../src/components/ui/', import.meta.url));
  const components = ui.filter((f) => /^G\w+\.tsx$/.test(f) && !f.includes('.test.')).map((f) => f.replace('.tsx', ''));
  // The 19 components in GemsForgeAPI Console/packages/ui at the provenance commit.
  assert.deepEqual(components.sort(), [
    'GCheckboxField', 'GDateField', 'GImageField', 'GMultiSelectField', 'GSearchField', 'GSelectField', 'GStructuralField', 'GSwitch',
    'GemButton', 'GemCard', 'GemEmptyState', 'GemField', 'GemLoadingState', 'GemLogo', 'GemPrimitiveField', 'GemSectionHeader',
    'GemStatusPill', 'GemTextField', 'GemTypography',
  ].sort());
  assert.ok(ui.filter((f) => f.endsWith('.test.tsx')).length >= 9, 'component tests moved too');
  assert.ok(existsSync(new URL('../src/assets/brand/gemsforge-primary-logo.png', import.meta.url)));
});

test('the README records where the package came from', () => {
  const readme = read('README.md');
  assert.match(readme, /GemsForgeAPI `Console\/packages\/ui`/);
  assert.match(readme, /b41e9d46408e56d5e266c5a2e93d4260d8abf356/);
  assert.match(readme, /sand/);
  assert.match(readme, /light_gemsforge/);
});

test('the config reads the generated Tamagui tokens and renames wireframe to sand', () => {
  const config = read('src/design-system/tamagui.config.ts');
  assert.match(config, /from "@gemsforge\/tokens\/tamagui\.json"/);
  assert.match(config, /export const sandColors/);
  assert.match(config, /light_gemsforge:/);
  assert.match(config, /dark_gemsforge:/);
  // The old names survive only as aliases, never as the source of a value.
  assert.doesNotMatch(config, /\n  wireframe[A-Z]\w*: "#/);
  assert.doesNotMatch(config.slice(config.indexOf('  themes: {')), /gemColors\.wireframe/);
});
