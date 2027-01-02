// Component contracts (GemsForge/ui#2): one JSON file per component, read by agents, the catalog and tests.
// The format is described in packages/ui/contracts/README.md. No dependencies: plain checks, plain errors.
// Contracts are untrusted JSON until validated, so the public functions take `unknown` and narrow it.
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

export const LAYERS = ['base', 'gemsforge'] as const;
/** Every component must style at least these states. */
export const REQUIRED_STATES = ['default', 'focus-visible', 'disabled'] as const;
/** Minimum touch target in px, matching the --target-touch token. `height` is the size with a mouse (--target-min, 36px). */
export const MIN_TARGET = 44;
/** Minimum target for the opt-in compact size (.gf-compact): WCAG 2.2 AA 2.5.8, for dense desktop pages such as a project notebook. */
export const MIN_COMPACT_TARGET = 24;

const PASCAL = /^[A-Z][A-Za-z0-9]*$/;
const CAMEL = /^[a-z][A-Za-z0-9]*$/;
const KEBAB = /^[a-z][a-z0-9-]*$/;
const ARIA = /^aria-[a-z]+$/;
/** Fields a GemsForge variant may add to its base; everything else is inherited. */
const ADDITIVE = ['props', 'states', 'slots', 'tokens', 'keyboard', 'do', 'dont'];
const OPTION_SETS = ['variants', 'tones', 'sizes'];
const BASE_FIELDS = ['name', 'layer', 'purpose', 'element', 'accessibility', ...OPTION_SETS, 'props', 'states', 'slots', 'tokens', 'keyboard', 'motion', 'do', 'dont', 'sources'];
const VARIANT_FIELDS = ['name', 'layer', 'extends', 'purpose', 'narrow', 'motion', 'sources', ...ADDITIVE];

/** The shape of a valid contract (see contracts/README.md). Fields are checked by validateContract. */
export interface Contract {
  name: string;
  layer: (typeof LAYERS)[number];
  extends?: string;
  purpose: { use: string; avoid: string };
  element?: { default: string; when?: { condition: string; element: string }[] };
  accessibility?: { role: string; name: string; aria?: { attribute: string; when: string }[]; checklist: string[] };
  variants?: { options: string[]; default: string };
  tones?: { options: string[]; default: string };
  sizes?: { options: { name: string; height: number; target: number }[]; default: string };
  narrow?: Partial<Record<'variants' | 'tones' | 'sizes', string[]>>;
  props?: { name: string; type: string; description: string; default?: unknown; required?: boolean }[];
  states?: string[];
  slots?: { name: string; description: string; required?: boolean }[];
  tokens?: string[];
  keyboard?: { keys: string[]; action: string }[];
  motion?: { effect: string; reducedMotion: string };
  do?: string[];
  dont?: string[];
  sources?: string[];
}

/** A JSON object read from a contract file before validation: every field is still unknown. */
type JsonObject = Record<string, unknown>;

const isObject = (v: unknown): v is JsonObject => v !== null && typeof v === 'object' && !Array.isArray(v);
const isList = (v: unknown): v is unknown[] => Array.isArray(v);
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const whole = (v: unknown): v is number => Number.isInteger(v);
const typeOf = (v: unknown): string => (Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v);
/** A field of an object, or undefined when `v` is not an object. */
const field = (v: unknown, key: string): unknown => (isObject(v) ? v[key] : undefined);
/** `v` when it is a list, otherwise an empty list. */
const listOr = (v: unknown): unknown[] => (isList(v) ? v : []);

/** One item of the accessibility checklist (GemsForge/ui#11). */
export interface ChecklistItem {
  id: string;
  title: string;
  wcag: string[];
  rule: string;
  check: 'automated' | 'manual';
  how: string;
}

/** The accessibility checklist shipped with this package (accessibility/checklist.json). */
export function checklist(): ChecklistItem[] {
  const require = createRequire(import.meta.url);
  return (require('../../accessibility/checklist.json') as { items: ChecklistItem[] }).items;
}

/**
 * accessibility.checklist links the checklist items a component satisfies (GemsForge/ui#11). Every base
 * contract links at least one, only known ids, and the ones its own fields imply: a size set means
 * target-size, a motion effect means reduced-motion, keyboard keys mean keyboard.
 */
function checkChecklist(errors: string[], c: JsonObject, list: unknown, ids: Set<string>): void {
  if (!isList(list) || list.length === 0) {
    errors.push(`accessibility.checklist must list the checklist items it satisfies (${[...ids].join(', ')})`);
    return;
  }
  for (const id of list) if (typeof id !== 'string' || !ids.has(id)) errors.push(`accessibility.checklist: "${String(id)}" is not a checklist item`);
  if (new Set(list).size !== list.length) errors.push('accessibility.checklist has a repeated item');
  const motion = c.motion;
  const implied: [boolean, string, string][] = [
    [c.sizes !== undefined, 'target-size', 'it has sizes'],
    [isObject(motion) && text(motion.effect) && motion.effect !== 'none', 'reduced-motion', 'it has motion'],
    [isList(c.keyboard) && c.keyboard.length > 0, 'keyboard', 'it lists keys'],
  ];
  for (const [applies, id, why] of implied) if (applies && !list.includes(id)) errors.push(`accessibility.checklist must include "${id}": ${why}`);
}

/** Reads the custom property names (without "--") that @gemsforge/tokens defines. */
export function tokenNames(): Set<string> {
  const require = createRequire(import.meta.url);
  const css = readFileSync(require.resolve('@gemsforge/tokens/tokens.css'), 'utf8');
  return new Set([...css.matchAll(/(?:^|[\s;{])--([a-z0-9-]+)\s*:/g)].map((m) => m[1] as string));
}

/** A token reference is an exact name ("r-ctl") or a family ("space-*") that matches at least one name. */
function tokenExists(ref: string, names: Set<string>): boolean {
  if (ref.endsWith('-*')) {
    const prefix = ref.slice(0, -1);
    return [...names].some((n) => n.startsWith(prefix));
  }
  return names.has(ref);
}

function checkStrings(errors: string[], path: string, list: unknown, { pattern, nonEmpty = true }: { pattern?: RegExp; nonEmpty?: boolean } = {}): void {
  if (!isList(list)) {
    errors.push(`${path} must be an array, got ${typeOf(list)}`);
    return;
  }
  if (nonEmpty && list.length === 0) errors.push(`${path} must not be empty`);
  const seen = new Set<string>();
  list.forEach((item, i) => {
    if (!text(item)) return errors.push(`${path}[${i}] must be a non-empty string`);
    if (pattern && !pattern.test(item)) errors.push(`${path}[${i}] "${item}" has the wrong form`);
    if (seen.has(item)) errors.push(`${path} lists "${item}" twice`);
    seen.add(item);
  });
}

function checkNamedList(errors: string[], path: string, list: unknown, fields: Record<string, string>, { nonEmpty = false, pattern = CAMEL }: { nonEmpty?: boolean; pattern?: RegExp } = {}): void {
  if (!isList(list)) {
    errors.push(`${path} must be an array, got ${typeOf(list)}`);
    return;
  }
  if (nonEmpty && list.length === 0) errors.push(`${path} must not be empty`);
  const seen = new Set<unknown>();
  list.forEach((item, i) => {
    const at = `${path}[${i}]`;
    if (!isObject(item)) return errors.push(`${at} must be an object`);
    if (!text(item.name) || !pattern.test(item.name)) errors.push(`${at}.name must match ${pattern}`);
    if (seen.has(item.name)) errors.push(`${path} lists "${item.name}" twice`);
    seen.add(item.name);
    for (const [key, kind] of Object.entries(fields)) {
      const optional = kind.endsWith('?');
      const want = optional ? kind.slice(0, -1) : kind;
      if (item[key] === undefined) {
        if (!optional) errors.push(`${at}.${key} is required`);
      } else if (want === 'string' ? !text(item[key]) : typeOf(item[key]) !== want) {
        errors.push(`${at}.${key} must be a ${want === 'string' ? 'non-empty string' : want}`);
      }
    }
  });
}

function checkOptionSet(errors: string[], path: string, set: unknown, { sizes = false }: { sizes?: boolean } = {}): void {
  if (!isObject(set)) {
    errors.push(`${path} must be an object with "options" and "default"`);
    return;
  }
  const { options } = set;
  if (!isList(options) || options.length === 0) {
    errors.push(`${path}.options must be a non-empty array`);
    return;
  }
  const names: unknown[] = sizes ? options.map((o) => field(o, 'name')) : options;
  if (sizes) {
    options.forEach((o, i) => {
      const at = `${path}.options[${i}]`;
      if (!isObject(o)) return errors.push(`${at} must be an object with name and height`);
      const { height, target } = o;
      if (!text(o.name) || !KEBAB.test(o.name)) errors.push(`${at}.name must be a lowercase name`);
      if (!whole(height) || height <= 0) errors.push(`${at}.height must be a whole number of px`);
      const min = o.name === 'compact' ? MIN_COMPACT_TARGET : MIN_TARGET;
      if (!whole(target) || target < min) errors.push(`${at}.target must be at least ${min}px (touch target${o.name === 'compact' ? ', compact size' : ''})`);
      else if (whole(height) && target < height) errors.push(`${at}.target must not be smaller than its height`);
    });
  } else {
    checkStrings(errors, `${path}.options`, options, { pattern: KEBAB });
  }
  if (!names.includes(set.default)) errors.push(`${path}.default "${set.default}" is not one of its options`);
}

function checkFields(errors: string[], contract: JsonObject, allowed: readonly string[]): void {
  for (const key of Object.keys(contract)) {
    if (!allowed.includes(key)) errors.push(`unknown field "${key}"`);
  }
}

function checkShared(errors: string[], c: JsonObject, names: Set<string> | null): void {
  if (!text(c.name) || !PASCAL.test(c.name)) errors.push('name must be PascalCase, like "TextField"');
  if (!(LAYERS as readonly unknown[]).includes(c.layer)) errors.push(`layer must be one of ${LAYERS.join(', ')}`);
  if (!isObject(c.purpose) || !text(c.purpose.use) || !text(c.purpose.avoid)) {
    errors.push('purpose needs "use" (when to use it) and "avoid" (when not to, and what to use instead)');
  }
  if (c.props !== undefined) checkNamedList(errors, 'props', c.props, { type: 'string', description: 'string', required: 'boolean?' });
  if (isList(c.props)) {
    c.props.forEach((p, i) => {
      if (field(p, 'required') === true && field(p, 'default') !== undefined) errors.push(`props[${i}] "${field(p, 'name')}" is required, so it cannot have a default`);
    });
  }
  if (c.states !== undefined) checkStrings(errors, 'states', c.states, { pattern: KEBAB });
  if (c.slots !== undefined) checkNamedList(errors, 'slots', c.slots, { description: 'string', required: 'boolean?' });
  if (c.tokens !== undefined) {
    checkStrings(errors, 'tokens', c.tokens, { pattern: /^[a-z][a-z0-9-]*(-\*)?$/ });
    if (names && isList(c.tokens)) {
      for (const t of c.tokens) if (text(t) && !tokenExists(t, names)) errors.push(`tokens: "${t}" is not a @gemsforge/tokens name`);
    }
  }
  if (c.keyboard !== undefined) {
    if (!isList(c.keyboard)) errors.push('keyboard must be an array');
    else c.keyboard.forEach((k, i) => {
      if (!isObject(k) || !isList(k.keys) || k.keys.length === 0 || !k.keys.every(text) || !text(k.action)) {
        errors.push(`keyboard[${i}] needs "keys" (non-empty list) and "action"`);
      }
    });
  }
  if (c.motion !== undefined && (!isObject(c.motion) || !text(c.motion.effect) || !text(c.motion.reducedMotion))) {
    errors.push('motion needs "effect" and "reducedMotion" (what happens when the user prefers reduced motion; "none" is allowed)');
  }
  for (const key of ['do', 'dont']) if (c[key] !== undefined) checkStrings(errors, key, c[key]);
  if (c.sources !== undefined) checkStrings(errors, 'sources', c.sources);
}

function checkBase(errors: string[], c: JsonObject, checklistIds: Set<string>): void {
  checkFields(errors, c, BASE_FIELDS);
  const element = c.element;
  if (!isObject(element) || !text(element.default)) errors.push('element.default must name the HTML element');
  else if (element.when !== undefined) {
    if (!isList(element.when)) errors.push('element.when must be an array');
    else element.when.forEach((w, i) => {
      if (!isObject(w) || !text(w.condition) || !text(w.element)) errors.push(`element.when[${i}] needs "condition" and "element"`);
    });
  }
  const a = c.accessibility;
  if (!isObject(a) || !text(a.role) || !text(a.name)) {
    errors.push('accessibility needs "role" and "name" (where the accessible name comes from)');
  } else if (a.aria !== undefined) {
    if (!isList(a.aria)) errors.push('accessibility.aria must be an array');
    else a.aria.forEach((x, i) => {
      if (!isObject(x) || !text(x.attribute) || !ARIA.test(x.attribute) || !text(x.when)) {
        errors.push(`accessibility.aria[${i}] needs an "attribute" like aria-busy and "when"`);
      }
    });
  }
  if (isObject(a)) checkChecklist(errors, c, a.checklist, checklistIds);
  checkOptionSet(errors, 'variants', c.variants);
  checkOptionSet(errors, 'tones', c.tones);
  // Optional: a container (Card, Dialog) has no touch target of its own; its controls carry their own.
  if (c.sizes !== undefined) checkOptionSet(errors, 'sizes', c.sizes, { sizes: true });
  for (const key of ['props', 'states', 'slots', 'tokens', 'keyboard', 'motion', 'do', 'dont']) {
    if (c[key] === undefined) errors.push(`${key} is required`);
  }
  if (isList(c.states)) {
    for (const s of REQUIRED_STATES) if (!c.states.includes(s)) errors.push(`states must include "${s}"`);
  }
  if (isList(c.tokens) && c.tokens.length === 0) errors.push('tokens must not be empty: style only through tokens');
}

function checkVariant(errors: string[], c: JsonObject, base: unknown): void {
  checkFields(errors, c, VARIANT_FIELDS);
  if (!text(c.extends)) {
    errors.push('a gemsforge contract must name the base contract it "extends"');
    return;
  }
  if (!isObject(base)) {
    errors.push(`extends "${c.extends}", but there is no base contract with that name`);
    return;
  }
  if (base.layer !== 'base') errors.push(`extends "${c.extends}", which is not a base contract`);
  const narrow = c.narrow;
  if (narrow !== undefined) {
    if (!isObject(narrow)) {
      errors.push('narrow must be an object');
      return;
    }
    for (const key of Object.keys(narrow)) {
      if (!OPTION_SETS.includes(key)) {
        errors.push(`narrow.${key}: only ${OPTION_SETS.join(', ')} can be narrowed`);
        continue;
      }
      const baseOptions = listOr(field(base[key], 'options'));
      const allowed = key === 'sizes' ? baseOptions.map((o) => field(o, 'name')) : baseOptions;
      const list = narrow[key];
      checkStrings(errors, `narrow.${key}`, list);
      if (isList(list)) {
        for (const o of list) {
          if (!allowed.includes(o)) errors.push(`narrow.${key}: "${o}" is not one of ${base.name}'s ${key} (${allowed.join(', ')})`);
        }
      }
    }
  }
  for (const key of ['props', 'slots']) {
    const taken = new Set(listOr(base[key]).map((x) => field(x, 'name')));
    for (const x of listOr(c[key])) if (taken.has(field(x, 'name'))) errors.push(`${key}: "${field(x, 'name')}" is already defined by ${base.name}; a variant may only add`);
  }
}

/** The fields every contract has, so a resolved contract can be typed; validateContract checks the rest. */
function isContract(v: unknown): v is Contract {
  return isObject(v) && text(v.name) && (LAYERS as readonly unknown[]).includes(v.layer) && isObject(v.purpose);
}

function checked(v: unknown): Contract {
  if (!isContract(v)) throw new TypeError('not a contract: validate it with validateContract first');
  return v;
}

/**
 * Validates one contract, given as parsed JSON of any shape. `bases` maps base contract names to
 * contracts, for gemsforge variants; `tokens` is the set of token names (from tokenNames()), or null
 * to skip the token check. Returns a list of readable errors; empty means valid.
 */
export function validateContract(
  contract: unknown,
  { bases = new Map(), tokens = null, checklistIds = new Set(checklist().map((i) => i.id)) }: { bases?: ReadonlyMap<string, unknown>; tokens?: Set<string> | null; checklistIds?: Set<string> } = {},
): string[] {
  const errors: string[] = [];
  if (!isObject(contract)) return ['a contract must be a JSON object'];
  checkShared(errors, contract, tokens);
  if (contract.layer === 'gemsforge') checkVariant(errors, contract, text(contract.extends) ? bases.get(contract.extends) : undefined);
  else if (contract.layer === 'base') checkBase(errors, contract, checklistIds);
  return errors;
}

/**
 * Returns the full contract a component follows. A base contract is returned as is. A gemsforge
 * variant inherits everything from its base, keeps only the narrowed options (the default moves to
 * the first allowed option when the base default is excluded), appends its additions, and replaces
 * motion when it sets its own. Pass contracts that validateContract accepts; it throws when the input
 * is not an object, a variant's base is missing, or the result has no name, layer or purpose.
 */
export function resolveContract(contract: unknown, bases: ReadonlyMap<string, unknown> = new Map()): Contract {
  if (!isObject(contract)) throw new TypeError('a contract must be a JSON object');
  if (contract.layer !== 'gemsforge') return checked(structuredClone(contract));
  const base = text(contract.extends) ? bases.get(contract.extends) : undefined;
  if (!isObject(base)) throw new Error(`${contract.name} extends "${contract.extends}", which does not exist`);
  const out: JsonObject = structuredClone(base);
  out.name = contract.name;
  out.layer = 'gemsforge';
  out.extends = base.name;
  out.purpose = structuredClone(contract.purpose);
  for (const key of OPTION_SETS) {
    const keep = field(contract.narrow, key);
    const set = out[key];
    if (!isList(keep) || !isObject(set)) continue;
    const named = (o: unknown): unknown => (key === 'sizes' ? field(o, 'name') : o);
    const options = listOr(set.options).filter((o) => keep.includes(named(o)));
    set.options = options;
    if (!keep.includes(set.default)) set.default = named(options[0]);
  }
  for (const key of ADDITIVE) {
    const added = contract[key];
    if (!added) continue;
    out[key] = key === 'states' || key === 'tokens'
      ? [...new Set([...listOr(out[key]), ...listOr(added)])]
      : [...listOr(out[key]), ...structuredClone(listOr(added))];
  }
  if (contract.motion) out.motion = structuredClone(contract.motion);
  out.sources = [...listOr(base.sources), ...listOr(contract.sources)];
  return checked(out);
}

/** One loaded contract file: its file name and its parsed JSON, not yet validated. */
export interface LoadedContract {
  file: string;
  contract: unknown;
}

/**
 * Loads every *.contract.json in a folder, keyed by contract name (or the file name when the JSON
 * has no string name). The contracts are not validated: pass them through validateContract or
 * checkContracts before trusting their shape.
 */
export function loadContracts(dir: string): Map<string, LoadedContract> {
  const contracts = new Map<string, LoadedContract>();
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.contract.json')).sort()) {
    const contract: unknown = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    const name = field(contract, 'name');
    contracts.set(typeof name === 'string' ? name : file, { file, contract });
  }
  return contracts;
}

/**
 * Checks a contracts folder and, optionally, a components folder. Every contract must be valid and
 * named after its file (Button.contract.json holds "Button"); every component folder must have a
 * valid contract of the same name. Returns a list of errors, each prefixed with the file it concerns.
 */
export function checkContracts({ contractsDir, componentsDir = null, tokens = tokenNames() }: { contractsDir: string; componentsDir?: string | null; tokens?: Set<string> | null }): string[] {
  const errors: string[] = [];
  const loaded = loadContracts(contractsDir);
  const bases = new Map<string, unknown>();
  for (const { contract } of loaded.values()) {
    const name = field(contract, 'name');
    if (field(contract, 'layer') === 'base' && typeof name === 'string') bases.set(name, contract);
  }
  for (const { file, contract } of loaded.values()) {
    const name = field(contract, 'name');
    if (file !== `${name}.contract.json`) errors.push(`${file}: file name must be ${name}.contract.json`);
    for (const e of validateContract(contract, { bases, tokens })) errors.push(`${file}: ${e}`);
  }
  if (componentsDir) {
    let components: string[] = [];
    try {
      components = readdirSync(componentsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
    }
    for (const name of components) {
      if (!loaded.has(name)) errors.push(`components/${name}: no contract; add contracts/${name}.contract.json`);
    }
  }
  return errors;
}
