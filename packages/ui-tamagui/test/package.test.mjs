import { test } from 'node:test';
import assert from 'node:assert/strict';

test('the package entry resolves by name through the workspace', async () => {
  const mod = await import('@gemsforge/ui-tamagui');
  assert.equal(typeof mod, 'object');
});
