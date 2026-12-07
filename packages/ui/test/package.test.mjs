import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const require = createRequire(import.meta.url);
const pkg = JSON.parse(readFileSync(here('../package.json'), 'utf8'));

test('the package entry resolves by name through the workspace', async () => {
  const mod = await import('@gemsforge/ui');
  assert.equal(typeof mod, 'object');
});

test('every export points at built JavaScript with typings next to it (GemsForge/ui#39)', () => {
  for (const [entry, target] of Object.entries(pkg.exports)) {
    if (entry.endsWith('.json')) continue;
    assert.match(target.default, /^\.\/dist\/.+\.js$/, `${entry} serves dist/`);
    assert.equal(target.types, target.default.replace(/\.js$/, '.d.ts'), `${entry} has types`);
    assert.ok(existsSync(here(`../${target.default}`)), `${target.default} is built`);
    assert.ok(existsSync(here(`../${target.types}`)), `${target.types} is built`);
  }
  assert.deepEqual(pkg.files.sort(), ['accessibility', 'contracts', 'dist', 'docs', 'screens', 'src'], 'src ships so source maps resolve');
  assert.equal(pkg.scripts.prepack, 'npm run build', 'a packed tarball is always freshly built');
});

test('the typings accept correct use and reject wrong props (GemsForge/ui#39)', () => {
  // TypeScript 7 does not export its bin, so find it next to its package.json.
  const tsc = join(dirname(require.resolve('typescript/package.json')), 'bin', 'tsc');
  try {
    execFileSync(process.execPath, [tsc, '-p', here('fixtures/consumer/tsconfig.json')], { encoding: 'utf8', stdio: 'pipe' });
  } catch (error) {
    assert.fail(`consumer type check failed:\n${error.stdout}${error.stderr}`);
  }
});

// Publishing (GemsForge/ui#47): the tarball holds the build, its source, contracts, docs and the checklist,
// and never tests, stories, Storybook output or fixtures.
test('the package is publishable and packs only what consumers use', () => {
  assert.equal(pkg.private, undefined, 'published to GitHub Packages since #47');
  const [{ files }] = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: here('..'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
  const tops = new Set(files.map((f) => f.path.split('/')[0]));
  for (const top of tops) assert.ok(['accessibility', 'contracts', 'dist', 'docs', 'screens', 'src', 'README.md', 'CHANGELOG.md', 'package.json'].includes(top), `${top} is not packed`);
  assert.ok(files.some((f) => f.path === 'dist/index.js') && files.some((f) => f.path === 'dist/index.d.ts'));
  assert.ok(!files.some((f) => /\.test\.|stories|storybook-static|fixtures/.test(f.path)));
});
