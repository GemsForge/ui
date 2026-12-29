// macOS and Windows disks usually ignore letter case (GemsForge/ui#250): `Batch.tsx` and `batch.ts` both
// compile to one `batch.js` there, and one overwrites the other. Linux keeps both, so CI needs this check.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

/** The path a file ends up at on a disk that ignores letter case, once TypeScript and JSX are compiled. */
const onDisk = (path) => (/\.d\.[cm]?ts$/i.test(path) ? path : path.replace(/\.([cm]?)(?:tsx?|jsx)$/i, '.$1js')).toLowerCase();

/** Groups of paths that would become the same file. */
function clashes(paths) {
  const groups = new Map();
  for (const path of paths) groups.set(onDisk(path), [...(groups.get(onDisk(path)) ?? []), path]);
  return [...groups.values()].filter((group) => group.length > 1);
}

test('files that differ only by letter case are found, also once compiled', () => {
  assert.deepEqual(clashes(['docs/Guide.md', 'docs/guide.md', 'docs/guide.txt']), [['docs/Guide.md', 'docs/guide.md']]);
  assert.deepEqual(clashes(['src/Batch.tsx', 'src/batch.ts', 'src/BatchTools.tsx']), [['src/Batch.tsx', 'src/batch.ts']]);
  assert.deepEqual(clashes(['a/index.ts', 'b/index.ts', 'a/index.mts', 'a/index.d.ts', 'a/index.css']), []);
});

test('no two tracked files become the same file on a disk that ignores letter case', () => {
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
  assert.ok(tracked.includes('package.json'), 'git must list the tracked files');
  assert.deepEqual(clashes(tracked), [], 'rename one file of each pair');
});
