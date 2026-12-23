// Lanes (GemsForge/ui#151). Contract: contracts/Lanes.contract.json. Where each item stands on its way
// through steps: one row per lane with its name, a small repo line, then steps (for example staging →
// release → production) joined by arrows. Each step has a caption, its text, an optional link (http or
// https only) and an optional tone, shown as a word as well as the tone's colour and line style. Steps wrap
// on narrow screens, never scrolling sideways. Styled by @gemsforge/tokens .gf-lanes.
import { useId, type ReactNode } from 'react';
import { safeHref } from '../../internal/cards.js';
import { cx } from '../../internal/cx.js';
import { StatusPill, statusTone, type StatusTone } from '../../internal/dashboard.js';
import { DEFAULT_TONE_WORDS } from '../StatusTable/helpers.js';

export interface LaneStep {
  /** Small caps label, for example "staging". */
  caption: ReactNode;
  /** What stands at this step, for example "PR #12 merged". */
  text: ReactNode;
  /** Makes the text a link; only http: and https: URLs become links. */
  link?: string;
  /** Colours the step and shows its word. No tone: a plain step with no word. */
  tone?: StatusTone;
  /** The step's word; defaults to toneWords. */
  word?: string;
}

export interface Lane {
  /** The lane's name, for example "Meter card". */
  lane: ReactNode;
  /** A small line under the name, for example "GemsForge/ui". */
  repo?: ReactNode;
  steps: readonly LaneStep[];
}

export interface LanesProps {
  /** Accessible name of the list of lanes. */
  label: string;
  items: readonly Lane[];
  /** The word for each tone. Default the kit's words (On track, Needs a look, Broken, Proposed). */
  toneWords?: Partial<Record<StatusTone, string>>;
  /** Heading level of the lane names. Default 3. */
  headingLevel?: 2 | 3 | 4;
  /** Shown when there are no lanes. Default "Nothing in flight." */
  empty?: ReactNode;
  /** compact: the dense notebook size. Same as .gf-compact on a container. Default default. */
  density?: 'default' | 'compact';
  className?: string;
}

/** Rows of steps joined by arrows. */
export function Lanes({ label, items, toneWords, headingLevel = 3, empty = 'Nothing in flight.', density = 'default', className }: LanesProps) {
  const uid = useId();
  const words = { ...DEFAULT_TONE_WORDS, ...toneWords };
  const Heading = `h${[2, 3, 4].includes(headingLevel) ? headingLevel : 3}` as 'h3';
  if (!items.length) return <p className={cx('gf-lanes__empty', density === 'compact' && 'gf-compact', className)}>{empty}</p>;
  return (
    <ul className={cx('gf-lanes', density === 'compact' && 'gf-compact', className)} aria-label={label}>
      {items.map((item, i) => (
        <li key={i} className="gf-lanes__row">
          <div className="gf-lanes__head">
            <Heading id={`${uid}-${i}`} className="gf-lanes__name">
              {item.lane}
            </Heading>
            {item.repo !== undefined && item.repo !== '' && <p className="gf-lanes__repo">{item.repo}</p>}
          </div>
          <ol className="gf-lanes__steps" aria-labelledby={`${uid}-${i}`}>
            {item.steps.map((step, j) => {
              const tone = step.tone === undefined ? null : statusTone(step.tone);
              const href = safeHref(step.link);
              const word = tone ? (step.word ?? words[tone]) : null;
              return (
                <li key={j} className={cx('gf-lanes__step', `gf-st-${tone ?? 'neutral'}`)}>
                  {j > 0 && (
                    <span className="gf-lanes__arrow" aria-hidden="true">
                      →
                    </span>
                  )}
                  <span className="gf-lanes__box">
                    <span className="gf-lanes__caption">{step.caption}</span>
                    <span className="gf-lanes__text">{href ? <a href={href}>{step.text}</a> : step.text}</span>
                    {tone && tone !== 'neutral' && word ? (
                      <StatusPill status={tone} label={word} className="gf-lanes__word" />
                    ) : tone === 'neutral' && word ? (
                      <span className="gf-lanes__word gf-status-pill gf-st-neutral">{word}</span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ol>
        </li>
      ))}
    </ul>
  );
}
