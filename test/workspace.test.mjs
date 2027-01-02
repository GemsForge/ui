// Workspace rules for GemsForge/ui#1: every package builds and tests from the root, publishes under
// the @gemsforge scope with a semantic version, and is documented in the root README.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const json = (p) => JSON.parse(read(p));
const semver = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;
const REGISTRY = 'https://npm.pkg.github.com';

const dirs = readdirSync(new URL('packages/', root), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();
const packages = dirs.map((dir) => ({ dir, pkg: json(`packages/${dir}/package.json`) }));

test('the workspace holds the library packages', () => {
  assert.deepEqual(packages.map((p) => p.pkg.name).sort(), ['@gemsforge/dev-companion', '@gemsforge/dev-console', '@gemsforge/editor', '@gemsforge/messenger', '@gemsforge/pdf', '@gemsforge/tokens', '@gemsforge/ui', '@gemsforge/ui-tamagui']);
  assert.deepEqual(json('package.json').workspaces, ['packages/*']);
  assert.equal(json('package.json').private, true, 'the workspace root must never publish');
});

for (const { dir, pkg } of packages) {
  test(`${pkg.name}: scope, version, registry and repository`, () => {
    assert.match(pkg.name, /^@gemsforge\//);
    assert.match(pkg.version, semver);
    assert.equal(pkg.publishConfig?.registry, REGISTRY);
    assert.equal(pkg.publishConfig?.access, 'restricted');
    assert.equal(pkg.repository?.url, 'https://github.com/GemsForge/ui.git');
    assert.equal(pkg.repository?.directory, `packages/${dir}`);
  });

  test(`${pkg.name}: has a test script and a README`, () => {
    assert.ok(pkg.scripts?.test, 'needs a test script so the root test command runs it');
    assert.ok(existsSync(new URL(`packages/${dir}/README.md`, root)));
  });

  if (!pkg.private) {
    test(`${pkg.name}: publishable packages carry a changelog for their version`, () => {
      const changelog = read(`packages/${dir}/CHANGELOG.md`);
      assert.match(changelog, new RegExp(`^## ${pkg.version.replaceAll('.', '\\.')}$`, 'm'));
    });
  }
}

test('changesets releases to the default branch with restricted access', () => {
  const config = json('.changeset/config.json');
  assert.equal(config.baseBranch, 'staging');
  assert.equal(config.access, 'restricted');
  assert.match(read('.npmrc'), /^@gemsforge:registry=https:\/\/npm\.pkg\.github\.com$/m);
});

test('the root README explains installing and using each package', () => {
  const readme = read('README.md');
  for (const { pkg } of packages) assert.ok(readme.includes(pkg.name), `README does not mention ${pkg.name}`);
  for (const heading of ['## Install', '## Develop', '## Releasing']) assert.ok(readme.includes(heading), `README needs "${heading}"`);
  assert.ok(readme.includes('npm.pkg.github.com'), 'README must explain the registry');
});

// #133: changeset publish tags versions with annotated `git tag -m`, which fails without a committer
// identity, and changesets ignores the failure. The release workflow must set one and must fail loudly
// when changesets announced tags that git does not hold.
test('the release workflow gives git an identity for tags and checks they exist', () => {
  const wf = read('.github/workflows/release.yml');
  assert.match(wf, /GIT_COMMITTER_NAME:/);
  assert.match(wf, /GIT_COMMITTER_EMAIL:/);
  assert.match(wf, /New tag:/);
  assert.match(wf, /git tag --points-at HEAD/);
});

// dev-console copies token values into its source, so building it before tokens leaves stale values (GemsForge/ui#168).
test('the root build builds tokens before the other packages', () => {
  const steps = json('package.json').scripts.build.split('&&').map((step) => step.trim());
  assert.equal(steps[0], 'npm run build -w @gemsforge/tokens');
  assert.ok(steps.slice(1).some((step) => step.includes('--workspaces')), 'then every package builds');
});
