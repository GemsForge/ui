// Component contracts (GemsForge/ui#2): the format, the seed contracts, variants and the CI check.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkContracts, loadContracts, resolveContract, tokenNames, validateContract } from '@gemsforge/ui/contracts';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const contractsDir = here('../contracts/');
const script = here('../scripts/check-contracts.mjs');
const tokens = tokenNames();
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const button = () => read(join(contractsDir, 'Button.contract.json'));
const textField = () => read(join(contractsDir, 'TextField.contract.json'));
const shimmer = () => read(here('fixtures/ShimmerButton.contract.json'));
const bases = () => new Map([['Button', button()], ['TextField', textField()]]);
const errorsOf = (contract) => validateContract(contract, { bases: bases(), tokens });

/** A scratch package: a contracts folder (copied from this package) and a components folder. */
function scratch() {
  const dir = mkdtempSync(join(tmpdir(), 'gf-contracts-'));
  // Only the two seed contracts, so a folder named Card has no contract in the scratch copy.
  mkdirSync(join(dir, 'contracts'));
  for (const name of ['Button', 'TextField']) cpSync(join(contractsDir, `${name}.contract.json`), join(dir, 'contracts', `${name}.contract.json`));
  mkdirSync(join(dir, 'components'));
  return { contracts: join(dir, 'contracts'), components: join(dir, 'components') };
}
function runCheck(dirs) {
  try {
    return { code: 0, out: execFileSync(process.execPath, [script, dirs.contracts, dirs.components], { encoding: 'utf8', stdio: 'pipe' }) };
  } catch (e) {
    return { code: e.status, out: `${e.stdout}${e.stderr}` };
  }
}

test('the shipped contracts are valid: the seeds (Button, TextField), the v0 components, the form kit, the app shell, the settings layout, the dashboard parts and the day rail and stage board, the workspace and the default look', () => {
  const loaded = loadContracts(contractsDir);
  assert.deepEqual([...loaded.keys()], ['AppLogo', 'AppShell', 'BannerHeader', 'BarList', 'Breadcrumb', 'Button', 'Card', 'Checklist', 'DayRail', 'DayTimeline', 'Dialog', 'EditSurface', 'EditableText', 'ErrorSummary', 'Field', 'FieldGroup', 'FlowMap', 'Form', 'FormActions', 'GlowCard', 'Icon', 'IconButton', 'Initials', 'ItemLabel', 'KindIcon', 'Lanes', 'MeterCard', 'NextUp', 'PrismMark', 'ProcessMap', 'QACard', 'Recap', 'RenewalCountdown', 'SectionHeading', 'SectionNav', 'SegmentedToggle', 'SettingsLayout', 'SlotTree', 'StageBoard', 'StatTile', 'StatusCard', 'StatusKey', 'StatusPill', 'StatusTable', 'StepList', 'Tag', 'TagGroup', 'Term', 'TextField', 'TimeBadge', 'WhoTag', 'WorkBoard', 'Workspace']);
  assert.deepEqual(checkContracts({ contractsDir, tokens }), []);
});

test('the schema covers every field the story lists', () => {
  const required = ['name', 'layer', 'purpose', 'element', 'accessibility', 'variants', 'tones', 'props', 'states', 'slots', 'tokens', 'keyboard', 'motion', 'do', 'dont'];
  for (const field of required) {
    const c = button();
    delete c[field];
    assert.ok(errorsOf(c).length > 0, `removing "${field}" must fail validation`);
  }
});

test('sizes is optional for containers but checked when present', () => {
  const c = button();
  delete c.sizes;
  assert.deepEqual(errorsOf(c), [], 'a container without its own target may omit sizes');
  const d = button();
  d.sizes.options[0].target = 30;
  assert.ok(errorsOf(d).some((e) => /at least 44px/.test(e)));
});

test('role and ARIA, purpose and motion need their parts', () => {
  const cases = [
    (c) => delete c.accessibility.role,
    (c) => delete c.accessibility.name,
    (c) => c.accessibility.aria.push({ attribute: 'busy', when: 'loading' }),
    (c) => delete c.purpose.avoid,
    (c) => delete c.motion.reducedMotion,
    (c) => (c.keyboard[0].keys = []),
    (c) => (c.element = { when: [] }),
  ];
  for (const change of cases) {
    const c = button();
    change(c);
    assert.ok(errorsOf(c).length > 0, `${change} must fail`);
  }
});

test('options, sizes and states are checked', () => {
  const cases = [
    [(c) => (c.variants.default = 'shiny'), /variants.default "shiny" is not one of its options/],
    [(c) => c.tones.options.push('primary'), /lists "primary" twice/],
    [(c) => (c.sizes.options[0].target = 32), /at least 44px/],
    [(c) => c.sizes.options.push({ name: 'compact', height: 20, target: 20 }), /at least 24px/],
    [(c) => (c.states = c.states.filter((s) => s !== 'focus-visible')), /must include "focus-visible"/],
    [(c) => c.props.push({ name: 'children', type: 'string', description: 'again' }), /lists "children" twice/],
    [(c) => Object.assign(c.props[0], { required: true, default: 'Save' }), /is required, so it cannot have a default/],
    [(c) => (c.colour = 'green'), /unknown field "colour"/],
    [(c) => (c.name = 'button'), /PascalCase/],
    [(c) => (c.layer = 'brand'), /layer must be one of base, gemsforge/],
  ];
  for (const [change, message] of cases) {
    const c = button();
    change(c);
    assert.match(errorsOf(c).join('\n'), message);
  }
});

test('tokens must be real @gemsforge/tokens names', () => {
  assert.ok(tokens.has('accent') && tokens.has('r-ctl') && tokens.has('target-min'));
  const c = button();
  c.tokens.push('brand-purple', 'shadow-*');
  const errors = errorsOf(c).join('\n');
  assert.match(errors, /"brand-purple" is not a @gemsforge\/tokens name/);
  assert.match(errors, /"shadow-\*" is not a @gemsforge\/tokens name/);
  c.tokens = [];
  assert.match(errorsOf(c).join('\n'), /style only through tokens/);
});

test('a GemsForge variant extends a base contract and narrows its options', () => {
  const variant = shimmer();
  assert.deepEqual(errorsOf(variant), []);
  const full = resolveContract(variant, bases());
  assert.equal(full.name, 'ShimmerButton');
  assert.equal(full.layer, 'gemsforge');
  assert.equal(full.extends, 'Button');
  assert.deepEqual(full.variants, { options: ['solid'], default: 'solid' });
  assert.deepEqual(full.tones, { options: ['primary'], default: 'primary' });
  assert.deepEqual(full.sizes, button().sizes, 'what is not narrowed is inherited');
  assert.deepEqual(full.keyboard, button().keyboard);
  assert.equal(full.props.at(-1).name, 'effect', 'props are added after the base props');
  assert.equal(full.props.length, button().props.length + 1);
  assert.match(full.motion.reducedMotion, /shimmer stops/);
  assert.equal(full.dont.length, button().dont.length + 1);
  const { extends: _, ...asBase } = full;
  assert.deepEqual(validateContract({ ...asBase, layer: 'base' }, { tokens }), [], 'the resolved contract is a complete contract');
});

test('narrowing moves the default to an allowed option', () => {
  const variant = shimmer();
  variant.narrow = { variants: ['outline', 'ghost'], sizes: ['lg'] };
  const full = resolveContract(variant, bases());
  assert.deepEqual(full.variants, { options: ['outline', 'ghost'], default: 'outline' });
  assert.equal(full.sizes.default, 'lg');
});

test('a variant can only narrow, never widen or redefine', () => {
  const cases = [
    [(v) => (v.narrow.tones = ['primary', 'brand']), /"brand" is not one of Button's tones/],
    [(v) => (v.narrow.variants = []), /narrow.variants must not be empty/],
    [(v) => (v.narrow.props = ['onPress']), /only variants, tones, sizes can be narrowed/],
    [(v) => v.props.push({ name: 'onPress', type: '() => void', description: 'again' }), /"onPress" is already defined by Button/],
    [(v) => (v.element = { default: 'div' }), /unknown field "element"/],
    [(v) => (v.extends = 'Card'), /no base contract with that name/],
    [(v) => delete v.extends, /must name the base contract it "extends"/],
  ];
  for (const [change, message] of cases) {
    const v = shimmer();
    change(v);
    assert.match(errorsOf(v).join('\n'), message);
  }
  const chained = shimmer();
  chained.name = 'SparkleButton';
  const withVariant = bases().set('ShimmerButton', shimmer());
  chained.extends = 'ShimmerButton';
  assert.match(validateContract(chained, { bases: withVariant, tokens }).join('\n'), /not a base contract/);
});

test('CI fails for a component without a valid contract', () => {
  const dirs = scratch();
  assert.equal(runCheck(dirs).code, 0, 'contracts alone pass');

  mkdirSync(join(dirs.components, 'Button'));
  mkdirSync(join(dirs.components, 'TextField'));
  const ok = runCheck(dirs);
  assert.equal(ok.code, 0, ok.out);
  assert.match(ok.out, /2 valid/);

  mkdirSync(join(dirs.components, 'Card'));
  const missing = runCheck(dirs);
  assert.equal(missing.code, 1);
  assert.match(missing.out, /components\/Card: no contract; add contracts\/Card\.contract\.json/);

  const broken = textField();
  delete broken.keyboard;
  writeFileSync(join(dirs.contracts, 'Card.contract.json'), JSON.stringify({ ...broken, name: 'Card' }));
  const invalid = runCheck(dirs);
  assert.equal(invalid.code, 1);
  assert.match(invalid.out, /Card\.contract\.json: keyboard is required/);

  writeFileSync(join(dirs.contracts, 'Card.contract.json'), JSON.stringify({ ...textField(), name: 'Tile' }));
  assert.match(runCheck(dirs).out, /Card\.contract\.json: file name must be Tile\.contract\.json/);
});

test('contracts are importable by package name', async () => {
  const { default: imported } = await import('@gemsforge/ui/contracts/Button.contract.json', { with: { type: 'json' } });
  assert.deepEqual(imported, button());
});

test('this package runs the contract check in npm run check', () => {
  const pkg = read(here('../package.json'));
  assert.match(pkg.scripts.check, /check-contracts\.mjs/);
  const root = read(here('../../../package.json'));
  assert.match(root.scripts.verify, /npm run check/);
});
