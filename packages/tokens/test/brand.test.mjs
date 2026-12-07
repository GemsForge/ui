// Brand exports (GemsForge/ui#13): every tool export is generated from the tokens, carries the brand kit
// and each brand and client skin, and the brand sheet shows skins, gem hues and type; the logo and the
// GemHues reconciliation are marked as to do.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadTokens, outputs } from '../scripts/build.mjs';
import { colorRows, skins, themeSlots } from '../scripts/brand.mjs';

const files = outputs(loadTokens());
const json = JSON.parse(files['dist/tokens.json']);
const brandHex = Object.values(json.brand).map((h) => h.toUpperCase());
const all = skins(json);

test('exports cover the brand and client skins, not the wireframe', () => {
  const names = all.map((s) => s.name);
  assert.deepEqual(names.slice(0, 2), ['GemsForge', 'GemsForge Dark']);
  for (const theme of ['espresso', 'ivory', 'onyx']) assert.ok(all.some((s) => s.theme === theme), theme);
  assert.ok(!all.some((s) => s.theme === 'wireframe'));
});

test('every tool has its export, and each one carries the brand kit', () => {
  for (const f of ['README.md', 'colors.csv', 'colors.md', 'canva.txt', 'apple/gemsforge-colors.js', 'brand-sheet.html']) assert.ok(files[`dist/brand/${f}`], f);
  for (const s of all) assert.ok(files[`dist/brand/office/${s.name}.xml`], `office ${s.name}`);
  for (const f of ['colors.csv', 'colors.md', 'canva.txt', 'brand-sheet.html']) for (const hex of brandHex) assert.ok(files[`dist/brand/${f}`].includes(hex), `${f} has ${hex}`);
  const readme = files['dist/brand/README.md'];
  for (const tool of ['Canva', 'Google Slides', 'Keynote', 'Pages', 'PowerPoint', 'CapCut']) assert.ok(readme.includes(tool), tool);
});

test('the hex and RGB sheet matches the tokens', () => {
  const lines = files['dist/brand/colors.csv'].trim().split('\n');
  assert.equal(lines[0], 'group,name,token,hex,r,g,b,use');
  assert.equal(lines.length - 1, colorRows(json).length);
  assert.ok(lines.includes('GemsForge brand,Forest,brand.forest,#365E3C,54,94,60,brand kit (layer 1)'));
  for (const line of lines.slice(1)) {
    const [, , , hex, r, g, b] = line.split(',');
    assert.deepEqual([r, g, b].map(Number), [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), line);
  }
  assert.ok(lines.some((l) => l.startsWith(`GemsForge Dark,accent,--accent,${json.themes.gemsforge.modes.dark.accent.toUpperCase()},`)));
});

test('Office theme colours are a complete clrScheme taken from the skin', () => {
  const slots = ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'];
  for (const s of all) {
    const xml = files[`dist/brand/office/${s.name}.xml`];
    assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8" standalone="yes"\?>\n<a:clrScheme xmlns:a="http:\/\/schemas.openxmlformats.org\/drawingml\/2006\/main" name="/);
    const found = [...xml.matchAll(/<a:(\w+)><a:srgbClr val="([0-9A-F]{6})"\/><\/a:\1>/g)].map((m) => m[1]);
    assert.deepEqual(found, slots, s.name);
    assert.ok(xml.includes(`<a:accent1><a:srgbClr val="${s.colors.accent.slice(1).toUpperCase()}"/>`), `${s.name} accent1 is the accent`);
  }
  const light = themeSlots(all[0], json);
  assert.equal(light[0][2], json.brand['green-black'], 'GemsForge text is green-black');
});

test('the Keynote and Pages script writes one colour list per palette with 0–1 sRGB', () => {
  const js = files['dist/brand/apple/gemsforge-colors.js'];
  const lists = JSON.parse(/const LISTS = (.*);\n/.exec(js)[1]);
  assert.deepEqual(lists.map(([n]) => n), ['GemsForge brand', 'GemsForge gem hues', ...all.map((s) => `${s.name} skin`)]);
  assert.deepEqual(lists[0][1][0], ['Forest', 0.2118, 0.3686, 0.2353]);
  for (const [, colors] of lists) for (const [, ...c] of colors) assert.ok(c.every((v) => v >= 0 && v <= 1));
  assert.match(js, /NSColorList\.alloc\.initWithName/);
  assert.match(js, /writeToURLError/);
});

test('the brand sheet shows the skins, gem hues and type, and marks the logo and GemHues as to do', () => {
  const html = files['dist/brand/brand-sheet.html'];
  assert.match(html, /<html lang="en"/);
  assert.ok(!/<link rel="stylesheet"/.test(html), 'self-contained: the token CSS is inlined');
  assert.ok(html.includes(files['dist/tokens.css']));
  for (const s of all) assert.ok(html.includes(`data-theme="${s.theme}" data-mode="${s.mode}"`), s.name);
  for (const hex of Object.values(json.scales.prism).filter((v) => v.startsWith('#'))) assert.ok(html.includes(hex.toUpperCase()), hex);
  for (const id of ['logo', 'brand', 'skins', 'gems', 'type']) assert.ok(html.includes(`<h2 id="${id}">`), id);
  assert.match(html, /To do:<\/strong> a vector GemsForge logo/);
  assert.match(html, /Olive Grove <code>#5C5E0D<\/code> \(not <code>#5CED0D<\/code>\)/);
  assert.ok(files['dist/brand/README.md'].includes('#5C5E0D'));
});

test('the brand exports are committed and current', () => {
  for (const [path, content] of Object.entries(files)) {
    if (!path.startsWith('dist/brand/')) continue;
    assert.equal(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'), content, path);
  }
});
