// StatusCard (GemsForge/ui#120). Contract: contracts/StatusCard.contract.json. The dashboard kit's card
// (GemsForge/platform#105): a titled box whose border carries the status (solid, dashed, dotted), with an
// optional pill, sentence, fact boxes, note with a time, and who acts next.
// Styled by @gemsforge/tokens .gf-status-card. Put several in a .gf-grid.
import { useId, type ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import { DASH_STATUSES, DashIcon, DEFAULT_STATUS_LABELS, StatusPill, type DashStatus } from '../../internal/dashboard.js';
import { TimeBadge } from '../TimeBadge/index.js';
import { WhoTag } from '../WhoTag/index.js';

export interface StatusCardFact {
  value: ReactNode;
  label: ReactNode;
  /** Colours this one number. */
  status?: DashStatus;
}

export interface StatusCardProps {
  title: ReactNode;
  /** Icon name from the dashboard set. Default folder. */
  icon?: string;
  /** The card's status; sets the border colour and line style. neutral has a plain border. */
  tone?: 'neutral' | DashStatus;
  /** Shows the status pill: true for the kit's word, or the page's own word. Needs a status tone. */
  pill?: boolean | string;
  /** One or two sentences. */
  children?: ReactNode;
  /** Up to three small number boxes. */
  facts?: readonly StatusCardFact[];
  /** A short muted line. */
  note?: ReactNode;
  /** A time shown as a badge after the note, for example "8:39 AM". */
  time?: ReactNode;
  /** Who takes the next step. */
  who?: { tone: 'you' | 'agent'; text: ReactNode };
  /** Heading level of the title. Default 3. */
  headingLevel?: 2 | 3 | 4;
  /** compact: the dense notebook size (14px text, one-line chips, 24px targets). Same as .gf-compact on a container. Default default. */
  density?: 'default' | 'compact';
  className?: string;
}

/** A card for one thing and its status. */
export function StatusCard({ title, icon = 'folder', tone = 'neutral', pill = false, children, facts = [], note, time, who, headingLevel = 3, density = 'default', className }: StatusCardProps) {
  const uid = useId();
  const status = DASH_STATUSES.includes(tone as DashStatus) ? (tone as DashStatus) : null;
  const Heading = `h${[2, 3, 4].includes(headingLevel) ? headingLevel : 3}` as 'h3';
  return (
    <article className={cx('gf-status-card', status && `gf-st-${status}`, density === 'compact' && 'gf-compact', className)} aria-labelledby={`${uid}-t`}>
      <Heading id={`${uid}-t`} className="gf-status-card__title">
        <DashIcon name={icon} />
        {title}
      </Heading>
      {pill && status && <StatusPill status={status} label={typeof pill === 'string' ? pill : DEFAULT_STATUS_LABELS[status].label} />}
      {children && <div className="gf-status-card__text">{children}</div>}
      {facts.length > 0 && (
        <dl className="gf-status-card__facts">
          {facts.slice(0, 3).map((fact, i) => (
            <div key={i} className={cx('gf-status-card__fact', fact.status && DASH_STATUSES.includes(fact.status) && `gf-st-${fact.status}`)}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {(note || time) && (
        <span className="gf-status-card__note">
          {note}
          {note && time ? ' ' : null}
          {time && <TimeBadge>{time}</TimeBadge>}
        </span>
      )}
      {who && <WhoTag tone={who.tone}>{who.text}</WhoTag>}
    </article>
  );
}
