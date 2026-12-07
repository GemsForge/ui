// Screen contracts (GemsForge/ui#16): one JSON file per screen, next to the screen's Storybook story, naming
// its layout template, what fills each region (library components by name and option), its four states
// and its breakpoints. validateScreen checks one contract against the component contracts and the
// template registry (screens/templates.json); checkScreens checks a folder, including that each contract
// has its story and the story shows every state. Format: screens/README.md.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { loadContracts, resolveContract, type Contract } from '../contracts/index.js';

/** The states every screen describes, and the story export that shows each one. */
export const SCREEN_STATES = ['loading', 'empty', 'error', 'success'] as const;
export type ScreenState = (typeof SCREEN_STATES)[number];
export const STATE_STORIES: Record<ScreenState, string> = { loading: 'LoadingState', empty: 'EmptyState', error: 'ErrorState', success: 'SuccessState' };

/** "base" is below the first breakpoint; the others are @gemsforge/tokens --bp-* names. */
export const BREAKPOINTS = ['base', 'sm', 'md', 'lg'] as const;
/** Every screen says what it does on a phone (base) and from 900px (md), where the templates change. */
export const REQUIRED_BREAKPOINTS = ['base', 'md'] as const;

export interface ComponentUse {
  component: string;
  variant?: string;
  tone?: string;
  size?: string;
  props?: Record<string, unknown>;
  content?: string;
}
export interface Region {
  content?: string;
  components?: ComponentUse[];
}
export interface Screen {
  name: string;
  purpose: string;
  frame?: { template: string; regions: Record<string, Region> };
  template: string;
  regions: Record<string, Region>;
  states: Record<ScreenState, { description: string; regions?: Record<string, Region> }>;
  breakpoints: { at: (typeof BREAKPOINTS)[number]; description: string }[];
}

export interface TemplateRegion {
  name: string;
  required?: boolean;
  description: string;
}
export interface Template {
  name: string;
  kind: 'frame' | 'in-frame' | 'page';
  regions: TemplateRegion[];
}
export interface Registry {
  templates: Template[];
  /** Library exports without a component contract that a screen may name (form templates, PageHeader). */
  parts: { name: string; from: string; description: string }[];
}

/** The template registry shipped with this package (screens/templates.json). */
export function templates(): Registry {
  const require = createRequire(import.meta.url);
  return require('../../screens/templates.json') as Registry;
}

type JsonObject = Record<string, unknown>;
const isObject = (v: unknown): v is JsonObject => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const SCREEN_FIELDS = ['name', 'purpose', 'frame', 'template', 'regions', 'states', 'breakpoints'];
const USE_FIELDS = ['component', 'variant', 'tone', 'size', 'props', 'content'];
const OPTION_KEYS = [['variant', 'variants'], ['tone', 'tones'], ['size', 'sizes']] as const;

export interface ScreenContext {
  /** Resolved component contracts by name (resolveContract output). */
  components: ReadonlyMap<string, Contract>;
  registry: Registry;
}

/** Component contracts from a contracts folder, resolved so variants carry their base's options. */
export function componentContracts(contractsDir: string): Map<string, Contract> {
  const loaded = loadContracts(contractsDir);
  const bases = new Map<string, unknown>();
  for (const [name, { contract }] of loaded) if (isObject(contract) && contract.layer === 'base') bases.set(name, contract);
  const out = new Map<string, Contract>();
  for (const [name, { contract }] of loaded) {
    try {
      out.set(name, resolveContract(contract, bases));
    } catch {
      // An invalid component contract is reported by checkContracts; the screen check skips it.
    }
  }
  return out;
}

function optionNames(set: unknown): string[] {
  if (!isObject(set) || !Array.isArray(set.options)) return [];
  return set.options.map((o) => (isObject(o) ? String(o.name) : String(o)));
}

function checkUse(errors: string[], at: string, use: unknown, ctx: ScreenContext): void {
  if (!isObject(use) || !text(use.component)) {
    errors.push(`${at} needs "component": a library component's name`);
    return;
  }
  for (const key of Object.keys(use)) if (!USE_FIELDS.includes(key)) errors.push(`${at}: unknown field "${key}" (use ${USE_FIELDS.join(', ')})`);
  const name = use.component;
  const contract = ctx.components.get(name);
  const part = ctx.registry.parts.find((p) => p.name === name);
  if (!contract && !part) {
    errors.push(`${at}: "${name}" is not a library component (no contracts/${name}.contract.json and not a listed part)`);
    return;
  }
  if (use.content !== undefined && !text(use.content)) errors.push(`${at}.content must be text`);
  if (use.props !== undefined && !isObject(use.props)) errors.push(`${at}.props must be an object`);
  if (!contract) {
    for (const [key] of OPTION_KEYS) if (use[key] !== undefined) errors.push(`${at}: ${name} has no contract, so it has no ${key} to choose`);
    return;
  }
  for (const [key, set] of OPTION_KEYS) {
    if (use[key] === undefined) continue;
    const options = optionNames(contract[set]);
    if (!options.includes(String(use[key]))) errors.push(`${at}: ${name} ${key} "${String(use[key])}" is not one of ${options.join(', ') || '(none)'}`);
  }
  if (isObject(use.props)) {
    const props = new Set((contract.props ?? []).map((p) => p.name));
    for (const key of Object.keys(use.props)) if (!props.has(key)) errors.push(`${at}: ${name} has no prop "${key}"`);
  }
}

function checkRegions(errors: string[], at: string, regions: unknown, template: Template, ctx: ScreenContext, { partial = false } = {}): void {
  if (!isObject(regions)) {
    errors.push(`${at} must be an object of ${template.name} regions`);
    return;
  }
  const known = new Map(template.regions.map((r) => [r.name, r]));
  for (const [name, region] of Object.entries(regions)) {
    if (!known.has(name)) {
      errors.push(`${at}.${name}: ${template.name} has no region "${name}" (it has ${[...known.keys()].join(', ')})`);
      continue;
    }
    if (!isObject(region) || (region.content === undefined && region.components === undefined)) {
      errors.push(`${at}.${name} needs "content" (text) or "components" (a list)`);
      continue;
    }
    if (region.content !== undefined && !text(region.content)) errors.push(`${at}.${name}.content must be text`);
    if (region.components !== undefined) {
      if (!Array.isArray(region.components) || region.components.length === 0) errors.push(`${at}.${name}.components must be a non-empty list`);
      else region.components.forEach((use, i) => checkUse(errors, `${at}.${name}.components[${i}]`, use, ctx));
    }
  }
  if (!partial) for (const r of template.regions) if (r.required && !(r.name in regions)) errors.push(`${at}: ${template.name} needs its "${r.name}" region`);
}

/** Checks one screen contract. Returns readable errors; empty means valid. */
export function validateScreen(screen: unknown, ctx: ScreenContext): string[] {
  const errors: string[] = [];
  if (!isObject(screen)) return ['a screen contract must be a JSON object'];
  for (const key of Object.keys(screen)) if (!SCREEN_FIELDS.includes(key)) errors.push(`unknown field "${key}" (use ${SCREEN_FIELDS.join(', ')})`);
  if (!text(screen.name) || !/^[A-Z][A-Za-z0-9]*$/.test(screen.name)) errors.push('name must be PascalCase, like LearningHome');
  if (!text(screen.purpose)) errors.push('purpose must say what the screen is for');

  const byName = new Map(ctx.registry.templates.map((t) => [t.name, t]));
  const template = text(screen.template) ? byName.get(screen.template) : undefined;
  if (!template) errors.push(`template must be one of ${ctx.registry.templates.filter((t) => t.kind !== 'frame').map((t) => t.name).join(', ')}`);
  else if (template.kind === 'frame') errors.push(`template: ${template.name} is a frame; put it in "frame" and name the page template here`);

  // The frame: required inside one, absent for whole-page templates.
  let frame: Template | undefined;
  if (screen.frame !== undefined) {
    if (!isObject(screen.frame) || !text(screen.frame.template)) errors.push('frame needs "template" (AppShell) and "regions"');
    else {
      frame = byName.get(screen.frame.template);
      if (!frame || frame.kind !== 'frame') errors.push(`frame.template "${screen.frame.template}" is not a frame template`);
      else checkRegions(errors, 'frame.regions', screen.frame.regions, frame, ctx);
    }
  }
  if (template?.kind === 'in-frame' && screen.frame === undefined) errors.push(`${template.name} goes inside a frame: add "frame": { "template": "AppShell", ... }`);
  if (template?.kind === 'page' && screen.frame !== undefined) errors.push(`${template.name} is a whole page: remove "frame"`);

  if (template && template.kind !== 'frame') checkRegions(errors, 'regions', screen.regions, template, ctx);

  // States: all four, each described; a state may replace regions of the template or the frame.
  if (!isObject(screen.states)) errors.push(`states must describe ${SCREEN_STATES.join(', ')}`);
  else {
    for (const key of Object.keys(screen.states)) if (!(SCREEN_STATES as readonly string[]).includes(key)) errors.push(`states.${key}: not a screen state (${SCREEN_STATES.join(', ')})`);
    for (const state of SCREEN_STATES) {
      const s = screen.states[state];
      if (!isObject(s) || !text(s.description)) {
        errors.push(`states.${state} needs a "description"`);
        continue;
      }
      if (s.regions !== undefined && template && template.kind !== 'frame') checkRegions(errors, `states.${state}.regions`, s.regions, template, ctx, { partial: true });
    }
  }

  // Breakpoints: what changes at each width, in order, with base and md always said.
  if (!Array.isArray(screen.breakpoints)) errors.push(`breakpoints must list ${REQUIRED_BREAKPOINTS.join(' and ')} at least`);
  else {
    const at = screen.breakpoints.map((b) => (isObject(b) ? b.at : undefined));
    screen.breakpoints.forEach((b, i) => {
      if (!isObject(b) || !(BREAKPOINTS as readonly unknown[]).includes(b.at) || !text(b.description)) {
        errors.push(`breakpoints[${i}] needs "at" (${BREAKPOINTS.join(', ')}) and "description"`);
      }
    });
    for (const need of REQUIRED_BREAKPOINTS) if (!at.includes(need)) errors.push(`breakpoints must include "${need}"`);
    if (new Set(at).size !== at.length) errors.push('breakpoints has a repeated "at"');
    const order = at.map((a) => (BREAKPOINTS as readonly unknown[]).indexOf(a));
    if (order.some((o, i) => i > 0 && o < (order[i - 1] ?? 0))) errors.push(`breakpoints must go from narrow to wide (${BREAKPOINTS.join(', ')})`);
  }
  return errors;
}

/**
 * Checks every *.screen.json under screensDir (and its subfolders): each is valid, its file name is its
 * name, its story (<Name>.stories.tsx) sits next to it, and the story exports one story per state
 * (LoadingState, EmptyState, ErrorState, SuccessState). Also flags a screen story with no contract.
 */
export function checkScreens({ screensDir, contractsDir, registry = templates() }: { screensDir: string; contractsDir: string; registry?: Registry }): string[] {
  const errors: string[] = [];
  if (!existsSync(screensDir)) return errors;
  const ctx: ScreenContext = { components: componentContracts(contractsDir), registry };
  const files = readdirSync(screensDir, { recursive: true, encoding: 'utf8' }).sort();
  const names = new Set<string>();
  for (const file of files.filter((f) => f.endsWith('.screen.json'))) {
    const path = join(screensDir, file);
    let screen: unknown;
    try {
      screen = JSON.parse(readFileSync(path, 'utf8'));
    } catch (e) {
      errors.push(`${file}: not valid JSON (${(e as Error).message})`);
      continue;
    }
    for (const e of validateScreen(screen, ctx)) errors.push(`${file}: ${e}`);
    const base = file.slice(0, -'.screen.json'.length);
    names.add(base);
    const name = isObject(screen) ? screen.name : undefined;
    if (typeof name === 'string' && !base.endsWith(name)) errors.push(`${file}: file name must be ${name}.screen.json`);
    const story = join(screensDir, `${base}.stories.tsx`);
    if (!existsSync(story)) {
      errors.push(`${file}: no story next to it; add ${base}.stories.tsx`);
      continue;
    }
    const source = readFileSync(story, 'utf8');
    for (const state of SCREEN_STATES) {
      if (!new RegExp(`export const ${STATE_STORIES[state]}\\b`).test(source)) errors.push(`${base}.stories.tsx: export a ${STATE_STORIES[state]} story for the ${state} state`);
    }
  }
  for (const file of files.filter((f) => f.endsWith('.stories.tsx'))) {
    const base = file.slice(0, -'.stories.tsx'.length);
    if (!names.has(base)) errors.push(`${file}: a screen story needs its contract, ${base}.screen.json`);
  }
  return errors;
}
