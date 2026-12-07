import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const doc = read('docs/fonts.md');
const { font } = JSON.parse(read('tokens/scales.json'));

const PLATFORMS = ['Web', 'iOS', 'Android', 'Apple apps', 'Google Workspace', 'Canva', 'CapCut', 'Word and PDF'];

// Rows of the markdown table that follows `heading`, as arrays of trimmed cells.
function table(heading) {
  const start = doc.indexOf(heading);
  assert.ok(start >= 0, `missing section ${heading}`);
  const lines = doc.slice(start).split('\n').slice(1);
  const first = lines.findIndex((l) => l.startsWith('|'));
  const rows = [];
  for (const line of lines.slice(first)) {
    if (!line.startsWith('|')) break;
    rows.push(line.slice(1, -1).split('|').map((c) => c.trim()));
  }
  return rows.slice(2); // drop header and separator
}

test('role stacks match the font tokens exactly', () => {
  const roles = Object.fromEntries(table('## Roles').map((r) => [r[1], r[2]]));
  assert.equal(roles['`--font-serif`'], '`' + font.serif + '`');
  assert.equal(roles['`--font-sans`'], '`' + font.sans + '`');
  assert.equal(roles['`--font-mono`'], '`' + font.mono + '`');
});

test('every role maps to every platform with a fallback', () => {
  const rows = table('## Platform map');
  assert.deepEqual(rows.map((r) => r[0].replace(/ \(.*\)$/, '')), PLATFORMS);
  for (const r of rows) {
    assert.equal(r.length, 5, `${r[0]} needs display, body, code and fallback`);
    for (const cell of r) assert.ok(cell.length > 0, `${r[0]} has an empty cell`);
  }
});

test('every font the guide names has a licence row', () => {
  const licensed = table('## Licences').flatMap((r) => r[0].split(',').map((n) => n.trim()));
  const named = [
    'Georgia', 'Avenir Next', 'Figtree', 'Gelasio', 'Source Code Pro', 'Cormorant Garamond',
    'SF Mono', 'Menlo', 'Consolas', 'Segoe UI', 'Times New Roman',
  ];
  for (const name of named) assert.ok(licensed.includes(name), `no licence row for ${name}`);
  // Every family in the token stacks is a generic CSS keyword, or has a licence row
  // (directly, or through an alias for a font's PostScript name).
  const generic = new Set(['serif', 'sans-serif', 'monospace', 'system-ui', 'ui-monospace']);
  const alias = { 'SFMono-Regular': 'SF Mono' };
  for (const stack of Object.values(font)) {
    for (const fam of stack.split(',').map((f) => f.trim().replace(/'/g, ''))) {
      if (!generic.has(fam)) assert.ok(licensed.includes(alias[fam] ?? fam), `stack font ${fam} has no licence row`);
    }
  }
});

test('setup covers every platform and the heading override is the only exception', () => {
  for (const p of PLATFORMS) {
    const name = p === 'Apple apps' ? 'Apple apps (Pages, Keynote, Numbers)' : p;
    assert.ok(doc.includes(`### ${name}\n`), `no setup section for ${p}`);
  }
  assert.match(doc, /### The one exception: a product's heading font/);
  assert.match(doc, /`fonts\.heading`/);
});
