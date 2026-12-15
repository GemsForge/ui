// BarList (GemsForge/ui#120). Contract: contracts/BarList.contract.json. The dashboard kit's bar rows
// (GemsForge/platform#105): a comparison on one common scale, with each value written at the end of its
// bar so nothing depends on reading bar length or colour. Styled by @gemsforge/tokens .gf-bars.
import type { ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import { DASH_STATUSES, type DashStatus } from '../../internal/dashboard.js';

export interface BarListRow {
  label: ReactNode;
  /** A number of zero or more. Anything else counts as 0. */
  value: number;
  /** Colours this bar. */
  status?: DashStatus;
}

export interface BarListProps {
  rows: readonly BarListRow[];
  /** Accessible name of the list, for example "Open stories by repository". */
  label: string;
  /** The value a full bar stands for. Default: the largest value in rows. */
  max?: number;
  className?: string;
}

const amount = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0);

/** Rows of bars on one scale. */
export function BarList({ rows, label, max, className }: BarListProps) {
  const top = Math.max(1, amount(max), ...rows.map((row) => amount(row.value)));
  return (
    <ul className={cx('gf-bars', className)} role="list" aria-label={label}>
      {rows.map((row, i) => (
        <li key={i} className={cx('gf-bars__row', row.status && DASH_STATUSES.includes(row.status) && `gf-st-${row.status}`)}>
          <span className="gf-bars__label">{row.label}</span>
          <span className="gf-bars__track" aria-hidden="true">
            <i style={{ width: `${(amount(row.value) / top) * 100}%` }} />
          </span>
          <b className="gf-bars__value">{amount(row.value)}</b>
        </li>
      ))}
    </ul>
  );
}
