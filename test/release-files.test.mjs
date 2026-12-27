// The files each GitHub release carries (GemsForge/ui#212). The end-to-end test packs a real workspace
// package and serves it from a local stand-in for the registry; nothing is published or downloaded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { changelogSection, parseTag } from '../scripts/release-files.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const workflow = readFileSync(join(root, '.github/workflows/release.yml'), 'utf8');

test('a tag gives the name npm pack uses', () => {
  assert.deepEqual(parseTag('@gemsforge/ui-tamagui@0.1.7'), { name: '@gemsforge/ui-tamagui', version: '0.1.7', base: 'gemsforge-ui-tamagui-0.1.7' });
  for (const bad of ['v1.0.0', '@gemsforge/ui', '@gemsforge/ui@1.0.0; id', '@gemsforge/../x@1.0.0']) assert.throws(() => parseTag(bad), /Unexpected tag/);
});

test('the release text is one version of the changelog', () => {
  const changelog = '# @gemsforge/x\n\n## 0.10.0\n\n### Minor Changes\n\n- New.\n\n## 0.1.0\n\n- First.\n';
  assert.equal(changelogSection(changelog, '0.10.0'), '### Minor Changes\n\n- New.');
  assert.equal(changelogSection(changelog, '0.1.0'), '- First.');
  assert.throws(() => changelogSection(changelog, '0.2.0'), /no "## 0\.2\.0" section/);
});

test('the release holds the published bytes, a matching checksum and the changelog', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'release-files-'));
  const { version } = JSON.parse(readFileSync(join(root, 'packages/tokens/package.json'), 'utf8'));
  const file = `gemsforge-tokens-${version}.tgz`;
  execFileSync('npm', ['pack', '-w', '@gemsforge/tokens', '--ignore-scripts', '--silent', '--pack-destination', folder], { cwd: root });
  const published = readFileSync(join(folder, file));
  const server = createServer((request, response) => {
    if (request.url.endsWith('.tgz')) return response.end(published);
    const integrity = `sha512-${createHash('sha512').update(published).digest('base64')}`;
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify({ name: '@gemsforge/tokens', 'dist-tags': { latest: version }, versions: {
      [version]: { name: '@gemsforge/tokens', version, dist: { integrity, tarball: `http://${request.headers.host}/${file}` } } } }));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => { server.close(); rmSync(folder, { recursive: true, force: true }); });

  const output = join(folder, 'out');
  await promisify(execFile)(process.execPath, ['scripts/release-files.mjs', output, `@gemsforge/tokens@${version}`], {
    cwd: root,
    env: { ...process.env, npm_config_cache: join(folder, 'cache'), 'npm_config_@gemsforge:registry': `http://127.0.0.1:${server.address().port}/` },
  });
  assert.deepEqual(readdirSync(output).sort(), [`gemsforge-tokens-${version}.md`, file, `${file}.sha256`].sort());
  assert.deepEqual(readFileSync(join(output, file)), published);
  assert.equal(readFileSync(join(output, `${file}.sha256`), 'utf8'), `${createHash('sha256').update(published).digest('hex')}  ${file}\n`);
  assert.ok(readFileSync(join(output, `gemsforge-tokens-${version}.md`), 'utf8').trim());
});

test('the job that writes to the repository runs no repository code and attaches both files at once', () => {
  const job = workflow.slice(workflow.indexOf('\n  tag:'));
  assert.doesNotMatch(job, /actions\/checkout|npm |node /);
  assert.match(job, /gh release create "\$tag" "\$base\.tgz" "\$base\.tgz\.sha256"/);
  assert.equal(workflow.match(/contents: write/g).length, 1);
});
