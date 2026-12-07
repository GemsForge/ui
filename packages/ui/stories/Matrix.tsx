// Contract-driven story helpers (GemsForge/ui#12). Matrix renders a component in every variant, tone and
// size its contract lists, then in each named state; ThemeGrid repeats any content in every theme and mode.
import type { ReactNode } from 'react';
import { PAIRS } from './themes.js';

interface OptionSet {
  options: (string | { name: string })[];
  default: string;
}
export interface StoryContract {
  name: string;
  variants?: OptionSet;
  tones?: OptionSet;
  sizes?: OptionSet;
  states?: string[];
}

type Props = Record<string, unknown>;

export interface MatrixProps {
  contract: StoryContract;
  render: (props: Props) => ReactNode;
  /** The prop each option set maps to; null leaves it out. Defaults: variant, tone, size (only when there is a choice). */
  propNames?: Partial<Record<'variants' | 'tones' | 'sizes', string | null>>;
  /** Props that show each contract state; hover and focus-visible are shown by using the story. */
  states?: Record<string, Props>;
  /** Contract states with no meaning for this component, with why (a container has no disabled state). */
  notApplicable?: Record<string, string>;
}

const names = (set?: OptionSet) => (set ? set.options.map((o) => (typeof o === 'string' ? o : o.name)) : []);

/** A GemsForge variant's options and states: the base's, narrowed and added to (as resolveContract does). */
export function variantOf(base: StoryContract, variant: { name: string; narrow?: Partial<Record<'variants' | 'tones' | 'sizes', string[]>>; states?: string[] }): StoryContract {
  const out: StoryContract = { ...base, name: variant.name, states: [...new Set([...(base.states ?? []), ...(variant.states ?? [])])] };
  for (const key of ['variants', 'tones', 'sizes'] as const) {
    const keep = variant.narrow?.[key];
    const set = base[key];
    if (!keep || !set) continue;
    const options = set.options.filter((o) => keep.includes(typeof o === 'string' ? o : o.name));
    const first = options[0];
    out[key] = { options, default: keep.includes(set.default) ? set.default : typeof first === 'string' ? first : (first?.name ?? set.default) };
  }
  return out;
}

/** The contract states that can't be shown statically. */
export const INTERACTIVE = ['default', 'hover', 'focus-visible', 'active'];

export function Matrix({ contract, render, propNames = {}, states = {}, notApplicable = {} }: MatrixProps) {
  const axes = (['variants', 'tones', 'sizes'] as const).map((key) => {
    const values = names(contract[key]);
    const fallback = { variants: 'variant', tones: 'tone', sizes: 'size' }[key];
    const prop = key in propNames ? propNames[key] : values.length > 1 ? fallback : null;
    return { key, prop, values: prop ? values : [undefined] };
  });
  const combos: Props[] = [{}];
  for (const axis of axes) {
    const next: Props[] = [];
    for (const combo of combos) for (const v of axis.values) next.push(axis.prop && v !== undefined ? { ...combo, [axis.prop]: v } : combo);
    combos.splice(0, combos.length, ...next);
  }
  const label = (p: Props) => Object.values(p).join(' · ') || 'default';
  const missing = (contract.states ?? []).filter((s) => !INTERACTIVE.includes(s) && !(s in states) && !(s in notApplicable));
  return (
    <div className="gf-stack">
      <section aria-label={`${contract.name} options`} className="gf-stack">
        <p className="gf-kicker">Variants, tones and sizes</p>
        <div className="gf-grid">
          {combos.map((p) => (
            <figure key={label(p)} style={{ margin: 0 }}>
              <figcaption className="gf-hint">{label(p)}</figcaption>
              {render(p)}
            </figure>
          ))}
        </div>
      </section>
      {Object.keys(states).length > 0 && (
        <section aria-label={`${contract.name} states`} className="gf-stack">
          <p className="gf-kicker">States</p>
          <div className="gf-grid">
            {Object.entries(states).map(([state, p]) => (
              <figure key={state} style={{ margin: 0 }}>
                <figcaption className="gf-hint">{state}</figcaption>
                {render(p)}
              </figure>
            ))}
          </div>
        </section>
      )}
      {Object.keys(notApplicable).length > 0 && (
        <p className="gf-hint">
          Not applicable: {Object.entries(notApplicable).map(([state, why]) => `${state} (${why})`).join('; ')}.
        </p>
      )}
      {missing.length > 0 && <p className="gf-error">Contract states with no story: {missing.join(', ')}</p>}
    </div>
  );
}

/** Repeats the content once per theme and mode, each panel scoped with data-theme and data-mode. */
export function ThemeGrid({ children }: { children: ReactNode }) {
  return (
    <div className="gf-stack">
      {PAIRS.map(([theme, mode]) => (
        <section
          key={`${theme}-${mode}`}
          aria-label={`${theme} ${mode}`}
          data-theme={theme}
          data-mode={mode}
          style={{ background: 'var(--bg)', color: 'var(--ink)', padding: 'var(--space-5)', borderRadius: 'var(--r-card)' }}
        >
          <p className="gf-kicker">
            {theme} · {mode}
          </p>
          {children}
        </section>
      ))}
    </div>
  );
}
