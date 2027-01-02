// The editor must run in any app (GemsForge/ui#291): it imports only the libraries named here, never
// reaches the network or browser storage itself, names no app, and has no colors of its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const src = new URL('../src/', import.meta.url);
const files = readdirSync(src)
  .filter((name) => !name.includes('.test.'))
  .map((name) => ({ name, text: readFileSync(new URL(name, src), 'utf8') }));
const code = files.filter(({ name }) => /\.tsx?$/.test(name));
const allowed = /^(\.\/[A-Za-z]+\.js|@tiptap\/(core|starter-kit|pm\/[a-z]+)|lowlight|highlight\.js(\/lib\/languages\/[\w-]+)?|react|react-dom)$/;

test('the source imports only Tiptap, React, lowlight, highlight.js and itself', () => {
  assert.ok(code.length > 20, 'the source files were found');
  for (const { name, text } of code) {
    for (const [, from] of text.matchAll(/(?:\bfrom\s+|\bimport\s*\(?\s*)["']([^"']+)["']/g)) {
      assert.match(from, allowed, `${name} imports ${from}`);
    }
  }
});

test('the source leaves the network and browser storage to the app', () => {
  for (const { name, text } of code) assert.doesNotMatch(text, /\b(fetch\s*\(|localStorage|sessionStorage)/, name);
});

test('the source names no app', () => {
  for (const { name, text } of files) assert.doesNotMatch(text, /gems?\s?(forge|life)/i, name);
});

test('the stylesheet has no colors or fonts of its own, so no site gets another brand', () => {
  const css = files.find(({ name }) => name === 'editor.css').text.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|oklab|lab|lch)\(/i);
  for (const [, value] of css.matchAll(/font-family:\s*([^;]+);/g)) {
    assert.match(value, /^(inherit|ui-monospace,.*monospace|var\(--block-editor-heading-font, inherit\))$/);
  }
});

test('the built package loads in Node and exports its public parts', async () => {
  const editor = await import('../dist/index.js');
  assert.deepEqual(Object.keys(editor).sort(), [
    'BlockEditor', 'EditorConflictError', 'applyStep', 'blockKinds', 'createMemoryAdapter', 'inReadingOrder', 'saveSteps', 'stableJSON',
  ]);
});

test('the CSS export has a declaration for TypeScript side-effect imports', () => {
  const root = new URL('../', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
  const css = manifest.exports['./editor.css'];
  assert.match(readFileSync(new URL(css.types, root), 'utf8'), /export\s*\{\s*\}/);
  assert.match(readFileSync(new URL(css.default, root), 'utf8'), /block-editor/);
  assert.ok(manifest.files.includes(css.types.replace('./', '')));
});
