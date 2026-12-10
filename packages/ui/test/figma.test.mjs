// Figma Code Connect (GemsForge/ui#19): every mapped component has a contract, and every prop a Code Connect
// template sets exists in that contract, with values the contract allows. Storybook and the contracts are the
// source of truth; a template that drifts from them fails here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const figmaDir = here('../figma/');
const contractsDir = here('../contracts/');
const repoRoot = here('../../../');
const config = JSON.parse(readFileSync(here('../figma.config.json'), 'utf8'));

/** Reads a parserless template: its directives, the getEnum value maps, and the props its example sets. */
export function parseTemplate(source) {
  const directive = (name) => source.match(new RegExp(`^// ${name}=(.+)$`, 'm'))?.[1].trim();
  const enums = {};
  for (const m of source.matchAll(/const (\w+) = instance\.getEnum\('[^']+', \{([^}]*)\}\)/g)) {
    enums[m[1]] = [...m[2].matchAll(/:\s*('([^']*)'|true|false)/g)].map((v) => (v[2] !== undefined ? v[2] : v[1] === 'true'));
  }
  const example = source.match(/figma\.code`([\s\S]*?)`/)?.[1] ?? '';
  const props = new Set([
    ...[...example.matchAll(/\s(\w+)=["{]\$\{/g)].map((m) => m[1]),
    ...[...example.matchAll(/'\s(\w+)'/g)].map((m) => m[1]),
  ]);
  // Text between the tags is the children prop.
  if (/>\s*\$\{\w+\}\s*</.test(example)) props.add('children');
  const bindings = {};
  for (const m of example.matchAll(/\s(\w+)=["{]\$\{(\w+)\}/g)) bindings[m[1]] = m[2];
  return { url: directive('url'), component: directive('component'), source: directive('source'), enums, props: [...props], bindings };
}

const templates = readdirSync(figmaDir)
  .filter((f) => f.endsWith('.figma.ts'))
  .map((file) => ({ file, ...parseTemplate(readFileSync(join(figmaDir, file), 'utf8')) }));

test('figma.config.json includes the templates in figma/, and only parserless .figma.ts files exist', () => {
  assert.deepEqual(config.codeConnect.include, ['figma/*.figma.ts']);
  assert.ok(templates.length > 0, 'at least one Code Connect template');
  assert.deepEqual(readdirSync(figmaDir).filter((f) => !f.endsWith('.figma.ts')), [], 'no parser-based .figma.tsx files (Code Connect CLI v2 reads templates only)');
});

for (const t of templates) {
  test(`${t.file}: names its Figma node, its component and a source file that exists`, () => {
    assert.match(t.url ?? '', /^https:\/\/www\.figma\.com\/design\/[A-Za-z0-9]+\/[^?]+\?node-id=\d+-\d+$/);
    assert.equal(t.file, `${t.component}.figma.ts`);
    assert.ok(t.source && existsSync(join(repoRoot, t.source)), `source ${t.source} exists`);
  });

  test(`${t.file}: the component has a contract and every mapped prop is in it`, () => {
    const path = join(contractsDir, `${t.component}.contract.json`);
    assert.ok(existsSync(path), `${t.component} has a contract`);
    const contract = JSON.parse(readFileSync(path, 'utf8'));
    const names = new Set(contract.props.map((p) => p.name));
    assert.ok(t.props.length > 0, 'the template maps at least one prop');
    for (const prop of t.props) assert.ok(names.has(prop), `${prop} is a prop in ${t.component}.contract.json`);
  });

  test(`${t.file}: enum values are options the contract allows`, () => {
    const contract = JSON.parse(readFileSync(join(contractsDir, `${t.component}.contract.json`), 'utf8'));
    const options = {
      variant: contract.variants?.options,
      tone: contract.tones?.options,
      size: contract.sizes?.options.map((o) => o.name),
    };
    for (const [prop, variable] of Object.entries(t.bindings)) {
      const allowed = options[prop];
      const values = t.enums[variable];
      if (!allowed || !values) continue;
      assert.deepEqual([...new Set(values)].sort(), [...allowed].sort(), `${prop} maps every ${t.component} option, and only those`);
    }
    for (const [variable, values] of Object.entries(t.enums)) {
      if (Object.values(t.bindings).includes(variable)) continue;
      assert.ok(values.every((v) => typeof v === 'boolean'), `${variable} maps to booleans`);
      const prop = contract.props.find((p) => p.name === variable);
      assert.ok(prop && prop.type === 'boolean', `${variable} is a boolean prop in the contract`);
    }
  });
}
