// QACard and QAGrid (GemsForge/ui#151). Contract: contracts/QACard.contract.json. A question and its
// answer as one card: an icon plus "Q<n>", the question, the answer, a tone word (Answered, To do, Flagged)
// and an optional source. The whole card is one link when href is http or https; otherwise it is a plain
// card. Tones follow the kit's line styles (solid ok, dashed todo, dotted flag), so a card is never told
// apart by colour alone. QAGrid lays cards out in a wrapping list. Styled by @gemsforge/tokens .gf-qa-card.
import { useId, type ReactNode } from 'react';
import { safeHref } from '../../internal/cards.js';
import { cx } from '../../internal/cx.js';
import { DashIcon, type DashIconName, type DashStatus } from '../../internal/dashboard.js';

/** ok: answered. todo: still to answer. flag: an answer that needs attention. */
export type QATone = 'ok' | 'todo' | 'flag';

export interface QACardProps {
  /** The question's number, shown as "Q<n>". */
  n: number | string;
  question: ReactNode;
  answer: ReactNode;
  /** ok, todo or flag. Anything else reads as todo. Default todo. */
  tone?: QATone;
  /** Where the answer comes from, shown as "Source: …". */
  source?: ReactNode;
  /** Makes the whole card a link; only http: and https: URLs become links. */
  href?: string;
  /** The word for each tone. Default Answered, To do, Flagged. */
  toneWords?: Partial<Record<QATone, string>>;
  /** compact: the dense notebook size (24px targets). Same as .gf-compact on a container. Default default. */
  density?: 'default' | 'compact';
  className?: string;
}

export const DEFAULT_QA_WORDS: Record<QATone, string> = { ok: 'Answered', todo: 'To do', flag: 'Flagged' };
const TONE: Record<QATone, DashStatus> = { ok: 'ok', todo: 'watch', flag: 'broken' };
const ICON: Record<QATone, DashIconName> = { ok: 'check', todo: 'q', flag: 'flag' };

/** One question and its answer; the whole card is a link. */
export function QACard({ n, question, answer, tone = 'todo', source, href, toneWords, density = 'default', className }: QACardProps) {
  const uid = useId();
  const t: QATone = tone === 'ok' || tone === 'flag' ? tone : 'todo';
  const word = { ...DEFAULT_QA_WORDS, ...toneWords }[t];
  const url = safeHref(href);
  const cls = cx('gf-qa-card', `gf-st-${TONE[t]}`, url && 'gf-qa-card--link', density === 'compact' && 'gf-compact', className);
  const body = (
    <>
      {/* The spaces between the flex items aren't drawn, but keep the words apart in the link's name. */}
      <span className="gf-qa-card__head">
        <DashIcon name={ICON[t]} />
        <span id={`${uid}-n`} className="gf-qa-card__n">Q{n}</span>{' '}
        <span className={`gf-status-pill gf-st-${TONE[t]} gf-qa-card__word`}>{word}</span>
      </span>{' '}
      <span id={`${uid}-q`} className="gf-qa-card__q">{question}</span>{' '}
      <span className="gf-qa-card__a">{answer}</span>
      {source !== undefined && source !== null && source !== '' && (
        <>
          {' '}
          <span className="gf-qa-card__source">Source: {source}</span>
        </>
      )}
    </>
  );
  // The link is named by its own text (Q<n>, word, question, answer, source), so the name always matches what shows.
  if (url) {
    return (
      <a className={cls} href={url}>
        {body}
      </a>
    );
  }
  return (
    <article className={cls} aria-labelledby={`${uid}-n ${uid}-q`}>
      {body}
    </article>
  );
}

export interface QAGridProps {
  /** Accessible name of the list, for example "Open questions". */
  label: string;
  items: readonly QACardProps[];
  /** Shown when there are no cards. Default "No questions yet." */
  empty?: ReactNode;
  /** compact: the dense notebook size for every card. Default default. */
  density?: 'default' | 'compact';
  className?: string;
}

/** Question cards in a wrapping grid. */
export function QAGrid({ label, items, empty = 'No questions yet.', density = 'default', className }: QAGridProps) {
  if (!items.length) return <p className={cx('gf-qa-grid__empty', density === 'compact' && 'gf-compact', className)}>{empty}</p>;
  return (
    <ul className={cx('gf-qa-grid', density === 'compact' && 'gf-compact', className)} aria-label={label}>
      {items.map((item, i) => (
        <li key={i}>
          <QACard {...item} />
        </li>
      ))}
    </ul>
  );
}
