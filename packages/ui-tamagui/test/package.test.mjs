// @gemsforge/ui-tamagui (GemsForge/ui#14): the GemsForgeAPI Console package, moved here with a provenance
// note. Tamagui, React and Day.js stay peers so an app and the package share one runtime copy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json'));

test('the package exports its compiled build and keeps the runtime as peers', () => {
  assert.equal(pkg.name, '@gemsforge/ui-tamagui');
  assert.equal(pkg.private, undefined, 'published to GitHub Packages since GemsForge/ui#47');
  assert.deepEqual(pkg.exports['.'], { types: './dist/index.d.ts', import: './dist/index.js' });
  assert.equal(pkg.scripts.prepack, 'npm run build', 'a packed tarball is always freshly built');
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

// Publishing (GemsForge/ui#47): compiled JavaScript and typings, the logo image GemLogo imports, and no
// TypeScript source or tests. The build targets bundlers (Vite, Metro, webpack): imports have no extensions.
test('the tarball holds the build, its assets and typings, and nothing else', () => {
  const dir = fileURLToPath(new URL('..', import.meta.url));
  const [{ files }] = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
  const paths = files.map((f) => f.path);
  for (const p of paths) assert.match(p, /^(dist\/|README\.md$|CHANGELOG\.md$|package\.json$)/, p);
  for (const p of ['dist/index.js', 'dist/index.d.ts', 'dist/assets.d.ts', 'dist/assets/brand/gemsforge-primary-logo.png', 'dist/design-system/tamagui.config.js']) assert.ok(paths.includes(p), p);
  assert.ok(!paths.some((p) => /\.test\.|\.tsx?$/.test(p) && !p.endsWith('.d.ts')), 'no source or tests');
});
