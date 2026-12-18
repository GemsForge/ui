// StatTile (GemsForge/ui#120). Contract: contracts/StatTile.contract.json. The dashboard kit's number tile
// and big number (GemsForge/platform#105): one number, what it counts, and an optional status colour.
// Styled by @gemsforge/tokens .gf-stat. Put several in a .gf-stat-grid.
import type { ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import { DASH_STATUSES, DashIcon, type DashStatus } from '../../internal/dashboard.js';

export interface StatTileProps {
  /** The number or short value, for example 12 or "3 of 5". */
  value: ReactNode;
  /** What the number counts. */
  label: ReactNode;
  /** tile: compact, with an icon square, for the top of a page. plain: a large number with room for a note. */
  variant?: 'tile' | 'plain';
  /** Colours the number. neutral uses the accent. */
  tone?: 'neutral' | DashStatus;
  /** tile: icon name from the dashboard set. Default chart. */
  icon?: string;
  /** plain: one short line under the label. */
  note?: ReactNode;
  /** compact: the dense notebook size (14px text, one-line chips, 24px targets). Same as .gf-compact on a container. Default default. */
  density?: 'default' | 'compact';
  className?: string;
}

/** One number with its label. */
export function StatTile({ value, label, variant = 'tile', tone = 'neutral', icon = 'chart', note, density = 'default', className }: StatTileProps) {
  const plain = variant === 'plain';
  const status = DASH_STATUSES.includes(tone as DashStatus) ? `gf-st-${tone}` : false;
  return (
    <div className={cx('gf-stat', plain ? 'gf-stat--plain' : 'gf-stat--tile', status, density === 'compact' && 'gf-compact', className)}>
      {!plain && (
        <span className="gf-stat__icon">
          <DashIcon name={icon} />
        </span>
      )}
      <b className="gf-stat__value">{value}</b>
      <span className="gf-stat__label">{label}</span>
      {plain && note && <small className="gf-stat__note">{note}</small>}
    </div>
  );
}
