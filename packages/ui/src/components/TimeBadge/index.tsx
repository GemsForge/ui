// TimeBadge (GemsForge/ui#120). Contract: contracts/TimeBadge.contract.json. The dashboard kit's time badge
// and countdown chip (GemsForge/platform#105): every time of day gets a clock badge, and "next in 1h 31m"
// is outlined in the item's status. Styled by @gemsforge/tokens .gf-time-badge and .gf-countdown.
import type { ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import { DashIcon, dashStatus, type DashStatus } from '../../internal/dashboard.js';
import { formatDuration } from '../../internal/time.js';

export interface TimeBadgeProps {
  /** time: a clock badge around the text. countdown: a name and the time until it happens. */
  variant?: 'time' | 'countdown';
  /** time: the text, for example "8:39 AM". countdown: what happens, for example "Morning check". */
  children: ReactNode;
  /** countdown: hours from now. Not a number ahead shows "Not scheduled" and never looks healthy. */
  hours?: number;
  /** countdown: the item's status; outlines the chip. */
  tone?: DashStatus;
  /** Icon name from the dashboard set. Default clock. */
  icon?: string;
  className?: string;
}

/** A time of day, or a countdown to one. */
export function TimeBadge({ variant = 'time', children, hours, tone = 'ok', icon = 'clock', className }: TimeBadgeProps) {
  if (variant !== 'countdown') {
    return (
      <span className={cx('gf-time-badge', className)}>
        <DashIcon name={icon} />
        {children}
      </span>
    );
  }
  const scheduled = typeof hours === 'number' && Number.isFinite(hours) && hours >= 0;
  const status = dashStatus(!scheduled && tone === 'ok' ? 'watch' : tone);
  return (
    <span className={cx('gf-countdown', `gf-st-${status}`, className)}>
      <span className="gf-countdown__icon">
        <DashIcon name={icon} />
      </span>
      {children}
      {scheduled ? ' in ' : ' · '}
      <b>{formatDuration(scheduled ? (hours as number) : NaN)}</b>
    </span>
  );
}
