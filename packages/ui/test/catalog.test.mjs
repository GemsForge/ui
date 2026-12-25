// Storybook catalog (GemsForge/ui#12): every component contract has a story file that imports it, base
// components show their full matrix (variants, tones, sizes and states) through Matrix, every form and
// layout template has a story, and CI builds the catalog, smokes it and uploads it as an artifact.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { loadContracts } from '@gemsforge/ui/contracts';
import * as ui from '@gemsforge/ui';
import * as forms from '@gemsforge/ui/forms';

const dir = new URL('../stories/', import.meta.url);
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const files = readdirSync(dir).filter((f) => f.endsWith('.stories.tsx'));
const sources = new Map(files.map((f) => [f, readFileSync(new URL(f, dir), 'utf8')]));
const contracts = loadContracts(new URL('../contracts/', import.meta.url).pathname);
const importing = (name) => [...sources].filter(([, src]) => src.includes(`'../contracts/${name}.contract.json'`)).map(([f]) => f);

test('every contract is imported by a story file', () => {
  for (const name of contracts.keys()) assert.ok(importing(name).length > 0, `${name} has no story`);
});

test('base and GemsForge components show their contract matrix', () => {
  // Page and flow components map their states to stories through parameters.contract, or parameters.<name>Contract
  // for a second one in the same file (SettingsLayout, beside AppShell in Layouts).
  const flows = new Set(['AppShell', 'Form', 'SettingsLayout']);
  for (const [name] of contracts) {
    for (const file of importing(name)) {
      const src = sources.get(file);
      if (flows.has(name)) {
        const imported = src.match(new RegExp(`import (\\w+) from '\\.\\./contracts/${name}\\.contract\\.json'`))?.[1];
        assert.match(src, new RegExp(`[cC]ontract: \\{ name: ${imported}\\.name, states: \\{`), `${file} maps ${name} states`);
      }
      else assert.match(src, /<Matrix\b[\s\S]*contract=/, `${file} renders ${name} through Matrix`);
    }
  }
  for (const [file, src] of sources) {
    if (src.includes('<Matrix')) assert.match(src, /export const AllOptions\b/, `${file} has AllOptions`);
  }
});

test('every layout and form template has a story', () => {
  const all = [...sources.values()].join('\n');
  const layouts = Object.keys(ui).filter((k) => /Layout$/.test(k));
  const templates = Object.keys(forms).filter((k) => /^[A-Z]\w*Form$/.test(k) && k !== 'Form');
  assert.ok(layouts.length >= 5 && templates.length >= 4);
  for (const k of [...layouts, ...templates, 'AppShell']) assert.match(all, new RegExp(`<${k}\\b`), `${k} appears in a story`);
});

test('the theme toolbar lists every theme and mode from the tokens', () => {
  const preview = read('../.storybook/preview.tsx');
  const themes = read('../stories/themes.ts');
  assert.match(preview, /@gemsforge\/tokens\/tokens\.css/);
  assert.match(preview, /@gemsforge\/tokens\/components\.css/);
  assert.match(preview, /dataset\.theme/);
  assert.match(preview, /dataset\.mode/);
  assert.match(themes, /@gemsforge\/tokens\/tokens\.json/);
});

test('the catalog follows the browser colour scheme unless the toolbar sets a mode', () => {
  const preview = read('../.storybook/preview.tsx');
  assert.match(preview, /initialGlobals: \{[^}]*mode: 'auto'/);
  assert.match(preview, /if \(mode === 'auto'\) delete root\.dataset\.mode/);
  assert.match(preview, /value: 'auto', title: 'Match browser'/);
  assert.match(read('../scripts/smoke-storybook.mjs'), /colorScheme: mode/);
});

test('CI builds the catalog, smokes it and uploads it as an artifact', () => {
  const ci = read('../../../.github/workflows/test.yml');
  const pkg = JSON.parse(read('../package.json'));
  assert.ok(pkg.scripts['build-storybook'].startsWith('storybook build -o storybook-static'));
  assert.ok(pkg.scripts['smoke:storybook']);
  assert.match(pkg.scripts.check, /tsconfig\.stories\.json/, 'npm run check type-checks the stories');
  assert.match(ci, /catalog:/);
  assert.match(ci, /npm run build-storybook -w @gemsforge\/ui/);
  assert.match(ci, /npm run smoke:storybook -w @gemsforge\/ui/);
  assert.match(ci, /actions\/upload-artifact@v4[\s\S]*packages\/ui\/storybook-static/);
  assert.ok(!pkg.files.includes('stories') && !pkg.files.includes('.storybook'), 'stories are not shipped');
});
