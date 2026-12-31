import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { jpegSize, PDF_COLORS, pdfCanShow, pdfLogo, pdfMissing, renderPdf, SMALL_LOGO_BYTES } from '../dist/index.js';

const raw = (doc) => new TextDecoder('latin1').decode(renderPdf({ title: 'Letter', business: 'Sample Studio', subtitle: 'Signed', footer: 'f', blocks: [], ...doc }));
const words = (pdf) => [...pdf.matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)].map((m) => m[1]).join(' ');
const pageCount = (pdf) => pdf.match(/\/Type \/Page /g)?.length ?? 0;

/** One of everything, over three pages. */
const sample = {
  title: 'Sample Agreement', business: 'Sample Studio', subtitle: 'Signed January 5, 2026', footer: 'Fingerprint: 0123456789abcdef',
  blocks: [
    { kind: 'grid', rows: [[{ label: 'Client', value: 'Jordan Sample' }, { label: 'Fee', value: '€100 (one hundred)' }], [{ label: 'Service', value: 'A sample service' }]] },
    { kind: 'section', number: 1, heading: 'What we do', paragraphs: ['Plain words about the “work” — with \\ and (brackets). '.repeat(30)] },
    { kind: 'section', number: 12, heading: 'What you agree to', paragraphs: ['One paragraph. '.repeat(120), 'Another.'], initials: [{ label: 'Client initials', value: 'JS' }] },
    { kind: 'section', number: 13, heading: 'Long part', paragraphs: Array(9).fill('More sample words for a second page. '.repeat(14)) },
    { kind: 'grid', widths: [0.62, 0.38], rows: [[{ label: 'Client signature', value: 'Jordan Sample', signature: true }, { label: 'Date signed', value: 'January 5, 2026' }]] },
    { kind: 'note', heading: 'Small print', lines: ['Signed electronically.'] },
  ],
};

test('a file keeps its exact bytes from one version to the next', () => {
  // Sites make a saved letter's PDF again on request, so a change here changes old letters. Change the
  // checksum only on purpose, and say so in the changelog.
  const pdf = renderPdf({ ...sample, colors: { ink: '#101820', accent: '#7a1f3d', muted: '#4a5560' } });
  assert.equal(createHash('sha256').update(pdf).digest('hex'), 'e92302b45d54736f8f096ad837aef1003baaa66ff89489cd83c140adbff0c555');
});

test('a site that sets no colors gets black and gray', () => {
  const used = new Set([...raw(sample).matchAll(/([\d.]+ [\d.]+ [\d.]+) (?:rg|RG)/g)].map((m) => m[1]));
  assert.equal(used.size, 4, 'ink, accent, muted, and white for the section numbers');
  for (const color of used) assert.equal(new Set(color.split(' ')).size, 1, `${color} is not a gray`);
});

test('a site sets the colors it wants and the rest stay plain', () => {
  const pdf = raw({ ...sample, colors: { accent: '#0000ff' } });
  assert.ok(pdf.includes('0.000 0.000 1.000 rg'));
  assert.ok(pdf.includes('0.067 0.067 0.067 rg'), 'ink is still the default');
  assert.equal(PDF_COLORS.ink, '#111111');
});

test('a color that would break the file is refused', () => {
  for (const ink of ['red', '#fff', '#12345g', '#1234567', '', '0 0 0 rg (x) Tj', '#111111\n']) assert.throws(() => raw({ colors: { ink } }), RangeError, ink);
});

test('a long business name is printed in full', () => {
  const business = 'Sample Family Designers Builders And Bookkeepers Of The Greater Sampletown Area LLC';
  assert.ok(words(raw({ business })).includes(business));
});

test('the file is well formed across several pages', () => {
  const pdf = raw({
    title: 'Long', logo: { width: 1, height: 1, data: '00' },
    blocks: [
      { kind: 'grid', rows: [[{ label: 'Label', value: 'x'.repeat(900) }]] },
      { kind: 'section', number: 12, heading: 'Framed', paragraphs: ['Wörds (with \\ brackets) and “quotes” — '.repeat(400)], initials: [{ label: 'Client initials', value: 'JS' }] },
      { kind: 'note', lines: Array.from({ length: 90 }, (_, i) => `Line ${i}`) },
    ],
  });
  assert.match(pdf, /^%PDF-1\.4/);
  assert.doesNotMatch(pdf, /[^\x00-\x7f]/);
  assert.ok(pageCount(pdf) > 2);
  const xref = Number(pdf.match(/startxref\n(\d+)/)?.[1]);
  assert.equal(pdf.slice(xref, xref + 4), 'xref');
  // Every offset in the table points at its object, and every stream is as long as it says.
  [...pdf.slice(xref).matchAll(/(\d{10}) 00000 n/g)].forEach((m, i) => assert.ok(pdf.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`)));
  for (const m of pdf.matchAll(/\/Length (\d+) >>\nstream\n([\s\S]*?)endstream/g)) assert.equal(m[2].length, Number(m[1]));
  assert.ok(words(pdf).includes('Line 89'));
  assert.ok(words(pdf).includes(`Page ${pageCount(pdf)} of ${pageCount(pdf)}`));
  // Nothing is written below the page's bottom line except the three footer texts.
  const low = [...pdf.matchAll(/ (\d+\.\d\d) Td/g)].filter((m) => Number(m[1]) < 52);
  assert.equal(low.length, 3 * pageCount(pdf));
});

test('characters the fonts lack are named, so a site can refuse the file', () => {
  assert.equal(pdfCanShow('Zoë paid €100 — “thanks”\n'), true);
  assert.equal(pdfCanShow('e\u0301'), true, 'a letter and its accent typed apart');
  assert.deepEqual(pdfMissing('Łukasz 山田 山 ☐'), ['Ł', '山', '田', '☐']);
});

/** The start of a JPEG: a comment, then the part that holds its size. */
const jpeg = (width, height, colors = 3) =>
  new Uint8Array([0xff, 0xd8, 0xff, 0xfe, 0, 4, 1, 2, 0xff, 0xc0, 0, 17, 8, height >> 8, height & 255, width >> 8, width & 255, colors, 1, 0x11, 0, 0xff, 0xd9]);

test('a small color JPEG becomes the logo, unchanged', () => {
  const logo = pdfLogo(jpeg(400, 300).buffer);
  assert.deepEqual(logo, { width: 400, height: 300, data: Buffer.from(jpeg(400, 300)).toString('hex') });
  const pdf = raw({ logo });
  assert.ok(pdf.includes('/Width 400 /Height 300 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode]'));
  assert.ok(pdf.includes('/Logo Do'));
  assert.ok(!raw({ logo: null }).includes('/Logo'));
});

test('anything else is no logo, never an error', () => {
  const large = new Uint8Array(SMALL_LOGO_BYTES + 1);
  large.set(jpeg(400, 300));
  const broken = new Uint8Array([0xff, 0xd8, 0xff, 0xfe, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  for (const bad of [jpeg(4000, 300), jpeg(0, 300), jpeg(400, 300, 1), jpeg(400, 300).slice(0, 12), new Uint8Array(), new TextEncoder().encode('<svg></svg>'), broken, large]) {
    assert.equal(jpegSize(bad), null);
    assert.equal(pdfLogo(bad.slice().buffer), null);
  }
});

test('the package needs nothing else at run time', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.dependencies, undefined);
  const dist = new URL('../dist/', import.meta.url);
  for (const file of readdirSync(dist).filter((f) => f.endsWith('.js'))) {
    for (const [, from] of readFileSync(new URL(file, dist), 'utf8').matchAll(/from '([^']+)'/g)) assert.match(from, /^\.\//, file);
  }
});
