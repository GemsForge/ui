// SlotTree (GemsForge/ui#149). Contract: contracts/SlotTree.contract.json. A tree map of a project's
// parts: a root label, 2 to 4 branches (small caps headings joined to the root by lines) and slot chips that
// wrap. Each chip carries a tone (ok filled, watch dashed, broken dotted, neutral plain outline) and a word
// suffix such as "· Open", and is a Term: focusable, --target-min tall, with a tooltip of what is chosen.
// On a narrow container the branches stack under the root with a spine line. Styled by .gf-slot-tree.
import type { CSSProperties, ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import { statusTone, type StatusTone } from '../../internal/dashboard.js';
import { Term } from '../Term/index.js';

export interface Slot {
  /** The slot's name, for example "Hosting". */
  name: string;
  /** ok = chosen, watch = open, broken = blocked, neutral = proposed. No tone is neutral. */
  tone?: StatusTone;
  /** Word after the name; defaults to toneWords. "" hides it visually; the tone word is still read. */
  word?: string;
  /** What's chosen, shown in the tooltip. Default "Nothing chosen yet." */
  chosen?: ReactNode;
  /** An optional example line in the tooltip. */
  example?: ReactNode;
}

export interface SlotBranch {
  /** Small caps heading, for example "Build". */
  name: string;
  slots: readonly Slot[];
}

export interface SlotTreeProps {
  /** The root label, usually the project name. */
  root: ReactNode;
  /** 2 to 4 branches. */
  branches: readonly SlotBranch[];
  /** Accessible name of the tree. */
  label: string;
  /** Word for each tone. */
  toneWords?: Partial<Record<StatusTone, string>>;
  /** Heading level of the branch names. Default 3. */
  headingLevel?: 2 | 3 | 4;
  /** Shown when there are no branches. Default "No slots yet." */
  empty?: ReactNode;
  /** compact: the dense notebook size (14px text, one-line chips, 24px targets). Same as .gf-compact on a container. Default default. */
  density?: 'default' | 'compact';
  className?: string;
}

export const DEFAULT_SLOT_WORDS: Record<StatusTone, string> = { ok: 'Chosen', watch: 'Open', broken: 'Blocked', neutral: 'Proposed' };

/** A project's parts as a tree: root, branches, slot chips. */
export function SlotTree({ root, branches, label, toneWords, headingLevel = 3, empty = 'No slots yet.', density = 'default', className }: SlotTreeProps) {
  const words = { ...DEFAULT_SLOT_WORDS, ...toneWords };
  const Heading = `h${[2, 3, 4].includes(headingLevel) ? headingLevel : 3}` as 'h3';
  if (!branches.length) return <p className={cx('gf-slot-tree__empty', density === 'compact' && 'gf-compact', className)}>{empty}</p>;
  return (
    <section className={cx('gf-slot-tree', density === 'compact' && 'gf-compact', className)} aria-label={label} style={{ '--gf-slot-branches': Math.min(branches.length, 4) } as CSSProperties}>
      <p className="gf-slot-tree__root">{root}</p>
      <ul className="gf-slot-tree__branches">
        {branches.map((b, bi) => (
          <li key={`${bi}-${b.name}`} className="gf-slot-tree__branch">
            <Heading className="gf-slot-tree__label">{b.name}</Heading>
            <ul className="gf-slot-tree__slots" aria-label={b.name}>
              {b.slots.map((s, si) => {
                const tone = statusTone(s.tone);
                const word = s.word ?? words[tone];
                return (
                  <li key={`${si}-${s.name}`} className={`gf-slot-tree__slot gf-st-${tone}`}>
                    <Term definition={s.chosen ?? 'Nothing chosen yet.'} example={s.example} wordClassName="gf-slot-tree__chip">
                      {s.name}
                      {word ? <span className="gf-slot-tree__word">{' · '}{word}</span> : <span className="gf-visually-hidden">, {words[tone]}</span>}
                    </Term>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
