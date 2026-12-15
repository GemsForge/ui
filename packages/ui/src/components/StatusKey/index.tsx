// StatusKey (GemsForge/ui#120). Contract: contracts/StatusKey.contract.json. The plain-words meaning of each
// status, shown before the data (dashboard kit, GemsForge/platform#105). ProcessMap shows the same key.
// Styled by @gemsforge/tokens .gf-status-key.
import { cx } from '../../internal/cx.js';
import { DASH_STATUSES, DashIcon, STATUS_ICON, statusLabels, type DashStatus, type DashStatusLabel } from '../../internal/dashboard.js';

export interface StatusKeyProps {
  /** The page's words and meanings; missing ones use the kit's. */
  labels?: Partial<Record<DashStatus, DashStatusLabel>>;
  /** Which statuses to explain, in order. Default all three. */
  statuses?: readonly DashStatus[];
  /** Accessible name of the list. */
  label?: string;
  className?: string;
}

/** One box per status: its icon, word, meaning and line style. */
export function StatusKey({ labels: custom, statuses = DASH_STATUSES, label = 'Status key', className }: StatusKeyProps) {
  const labels = statusLabels(custom);
  return (
    <ul className={cx('gf-status-key', className)} aria-label={label}>
      {statuses.filter((s) => DASH_STATUSES.includes(s)).map((s) => (
        <li key={s} className={`gf-status-key__item gf-st-${s}`}>
          <span className="gf-status-key__name">
            <DashIcon name={STATUS_ICON[s]} />
            {labels[s].label}
          </span>
          {labels[s].meaning && <span className="gf-status-key__meaning">{labels[s].meaning}</span>}
          <span className="gf-status-key__line" aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
}
