// NextUp (GemsForge/ui#301). Contract: contracts/NextUp.contract.json. The top of an app page: the one thing that needs
// the reader, its action, and the other counts under it. Styled by @gemsforge/tokens .gf-next-up.
import { useId, type ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import { DashIcon, StatusPill, dashStatus, type DashIconName, type DashStatus } from '../../internal/dashboard.js';

export interface NextUpCount {
  value: number | string;
  /** The word on the pill, for example "Waiting on client". */
  label: string;
  /** No status is a plain pill, for example for finished things. */
  status?: DashStatus;
  /** The pill's icon, when the status's own doesn't suit the word. */
  icon?: DashIconName;
}

export interface NextUpProps {
  /** What needs the reader, in a few words, for example "2 clients need you today". */
  title: ReactNode;
  /** One sentence: what to do first. */
  children?: ReactNode;
  /** One button or link that starts it. */
  action?: ReactNode;
  /** Icon name from the dashboard set. Use check when nothing is waiting. */
  icon?: DashIconName;
  /** The other counts, shown under it. */
  counts?: readonly NextUpCount[];
  /** Accessible name of the counts. */
  countsLabel?: string;
  /** Heading level of the title. Default 2. */
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** What needs the reader now, with the one action that starts it. */
export function NextUp({ title, children, action, icon = 'alert', counts = [], countsLabel = 'Everything else', headingLevel = 2, className }: NextUpProps) {
  const uid = useId();
  const Heading = `h${[2, 3, 4].includes(headingLevel) ? headingLevel : 2}` as 'h2';
  return (
    <section className={cx('gf-next-up', className)} aria-labelledby={`${uid}-t`}>
      <div className="gf-next-up__lead">
        <span className="gf-next-up__icon">
          <DashIcon name={icon} />
        </span>
        <div className="gf-next-up__text">
          <Heading id={`${uid}-t`} className="gf-next-up__title">
            {title}
          </Heading>
          {children && <p className="gf-next-up__body">{children}</p>}
        </div>
        {action && <div className="gf-next-up__action">{action}</div>}
      </div>
      {counts.length > 0 && (
        <ul className="gf-next-up__counts" role="list" aria-label={countsLabel}>
          {counts.map((c, i) => (
            <li key={i}>
              <b>{c.value}</b>{' '}
              {c.status ? <StatusPill status={dashStatus(c.status)} label={c.label} icon={c.icon} /> : <span className="gf-status-pill">{c.label}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
