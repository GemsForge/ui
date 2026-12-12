import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GitStatus } from '../src/git.mjs';

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'Synthetic', GIT_AUTHOR_EMAIL: 'dev@example.test', GIT_COMMITTER_NAME: 'Synthetic', GIT_COMMITTER_EMAIL: 'dev@example.test' } });

test('reports branch, dirty files and ahead/behind against the release branches', async () => {
  const remote = mkdtempSync(join(tmpdir(), 'gf-remote-'));
  git(remote, 'init', '-q', '-b', 'master');
  writeFileSync(join(remote, 'a.txt'), '1');
  git(remote, 'add', '.'); git(remote, 'commit', '-qm', 'first');
  git(remote, 'branch', 'staging');
  const root = mkdtempSync(join(tmpdir(), 'gf-work-'));
  git(root, 'clone', '-q', remote, '.');
  git(root, 'checkout', '-qb', 'feat/1-thing', 'origin/staging');
  writeFileSync(join(root, 'b.txt'), '2');
  git(root, 'add', '.'); git(root, 'commit', '-qm', 'feat: synthetic change');
  writeFileSync(join(root, 'c.txt'), 'uncommitted');
  git(remote, 'checkout', '-q', 'master');
  writeFileSync(join(remote, 'd.txt'), '3');
  git(remote, 'add', '.'); git(remote, 'commit', '-qm', 'release');

  const status = new GitStatus({ root, config: { remote: 'origin', compare: ['staging', 'master', 'missing'] } });
  let summary = await status.summary();
  assert.equal(summary.branch, 'feat/1-thing');
  assert.equal(summary.dirtyFiles, 1);
  assert.equal(summary.commit.subject, 'feat: synthetic change');
  assert.deepEqual(summary.compare[0], { ref: 'origin/staging', ahead: 1, behind: 0, known: true });
  assert.deepEqual(summary.compare[1], { ref: 'origin/master', ahead: 1, behind: 0, known: true });
  assert.equal(summary.compare[2].known, false);

  await new GitStatus({ root, config: { remote: 'origin', compare: ['staging', 'master'] } }).fetch();
  summary = await status.summary(Date.now() + 10000);
  assert.deepEqual(summary.compare[1], { ref: 'origin/master', ahead: 1, behind: 1, known: true });
  assert.ok(summary.fetchedAt);
});

test('outside a repository it reports unavailable instead of failing', async () => {
  const summary = await new GitStatus({ root: mkdtempSync(join(tmpdir(), 'gf-none-')), config: { remote: 'origin', compare: ['staging'] } }).summary();
  assert.equal(summary.available, false);
});
