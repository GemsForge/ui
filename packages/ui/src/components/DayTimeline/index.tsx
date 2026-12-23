'use client';
// DayTimeline (GemsForge/ui#120). Contract: contracts/DayTimeline.contract.json. The dashboard kit's day
// timeline (GemsForge/platform#105): one lane per scheduled thing on a 24-hour axis, with a "now" marker.
// Every time is also written as a badge: read by assistive technology always, and shown on narrow widths
// where the markers shrink to dots. Styled by @gemsforge/tokens .gf-day.
import { useEffect, useState } from 'react';
import { cx } from '../../internal/cx.js';
import { DashIcon, dashStatus } from '../../internal/dashboard.js';
import { formatClock, nowIn, type TimelineLane, type WeekTime } from '../../internal/time.js';
import { TimeBadge } from '../TimeBadge/index.js';

export interface DayTimelineProps {
  lanes: readonly TimelineLane[];
  /** Accessible name, for example "When each scheduled task runs". */
  label: string;
  /** Where "now" is. Default: the current time in timeZone, updated every minute. null hides the marker. */
  now?: WeekTime | null;
  /** Time zone for the default "now". Default America/New_York (the owner's). */
  timeZone?: string;
  className?: string;
}

const AXIS = [0, 3, 6, 9, 12, 15, 18, 21, 24];
const axisLabel = (h: number) => (h % 24 === 0 ? '12a' : h === 12 ? '12p' : h < 12 ? `${h}a` : `${h - 12}p`);
const left = (hour: number) => `${(Math.max(0, Math.min(24, hour)) / 24) * 100}%`;

/** Lanes of scheduled times across one day. */
export function DayTimeline({ lanes, label, now: nowProp, timeZone = 'America/New_York', className }: DayTimelineProps) {
  // The clock starts after mount, so server and first client render match.
  const [clock, setClock] = useState<WeekTime | null>(null);
  useEffect(() => {
    if (nowProp !== undefined) return;
    setClock(nowIn(timeZone));
    const timer = setInterval(() => setClock(nowIn(timeZone)), 60_000);
    return () => clearInterval(timer);
  }, [nowProp, timeZone]);
  const now = nowProp !== undefined ? nowProp : clock;

  return (
    <section className={cx('gf-day', className)} aria-label={label}>
      <div className="gf-day__inner">
        <div className="gf-day__axis" aria-hidden="true">
          {AXIS.map((h) => (
            <span key={h} style={{ left: left(h) }}>
              {axisLabel(h)}
            </span>
          ))}
        </div>
        <ul className="gf-day__lanes" role="list">
          {lanes.map((lane, i) => {
            const status = dashStatus(lane.status);
            return (
              <li key={i} className={`gf-day__lane gf-st-${status}`}>
                <div className="gf-day__name">
                  <span className="gf-day__icon">
                    <DashIcon name={lane.icon || 'clock'} />
                  </span>
                  <div>
                    <b>{lane.name}</b>
                    {lane.note && <small>{lane.note}</small>}
                    <span className="gf-day__times">
                      {lane.times.map(([h, m], t) => (
                        <TimeBadge key={t}>{formatClock(h, m)}</TimeBadge>
                      ))}
                    </span>
                  </div>
                </div>
                <div className="gf-day__track" aria-hidden="true">
                  {lane.times.map(([h, m], t) => (
                    <span key={t} className="gf-day__dot" style={{ left: left(h + m / 60) }}>
                      {formatClock(h, m).replace(':00', '').replace(' ', '')}
                    </span>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
        {now && (
          <div className="gf-day__nowlayer" aria-hidden="true">
            <div className="gf-day__now" style={{ left: left(now.hour) }}>
              <b>now {formatClock(Math.floor(now.hour), Math.floor((now.hour % 1) * 60))}</b>
            </div>
          </div>
        )}
      </div>
      {now && <p className="gf-visually-hidden">It is now {formatClock(Math.floor(now.hour), Math.floor((now.hour % 1) * 60))}.</p>}
    </section>
  );
}
