'use client';
// DayRail (GemsForge/ui#131). Contract: contracts/DayRail.contract.json. One day as a planner column: hours
// down the side, each event a block from its start to its end, and a "now" line. The owner asked to keep it as
// a component on 16 Dec 2026 (Studio layout picker, round 2). Every event's time and title are text; the hour
// grid and now line are decorative, and the current time is also given as hidden text. Styled by
// @gemsforge/tokens .gf-rail.
import { useEffect, useState } from 'react';
import { cx } from '../../internal/cx.js';
import { DashIcon } from '../../internal/dashboard.js';
import { formatClock, nowIn, type WeekTime } from '../../internal/time.js';

/** How an event block looks: the dashboard status trio, plus "agent" for something that runs by itself. */
export type DayRailTone = 'ok' | 'watch' | 'broken' | 'agent';

/** One event on the rail. Times are hours of the day with minutes as a fraction (13.5 = 1:30 PM). */
export interface DayRailEvent {
  title: string;
  start: number;
  /** End hour. Default: half an hour after start. */
  end?: number;
  /** Icon name from the dashboard set. Default clock. */
  icon?: string;
  /** Default ok. watch = needs you (dashed), broken = overdue (dotted), agent = runs by itself (quiet). */
  tone?: DayRailTone;
  /** Opens the event, for example in the calendar. */
  href?: string;
}

export interface DayRailProps {
  events: readonly DayRailEvent[];
  /** Accessible name, for example "Today's calendar". */
  label: string;
  /** First hour shown (0-23). Default 8, widened to fit the earliest event. */
  startHour?: number;
  /** Last hour shown (1-24). Default 19, widened to fit the latest event. */
  endHour?: number;
  /** Where "now" is. Default: the current time in timeZone, updated every minute. null hides the line. */
  now?: WeekTime | null;
  /** Time zone for the default "now". Default America/New_York (the owner's). */
  timeZone?: string;
  /** Shown when there are no events. Default "Nothing scheduled today." */
  empty?: string;
  className?: string;
}

const TONES: readonly DayRailTone[] = ['ok', 'watch', 'broken', 'agent'];
const toneOf = (t: unknown): DayRailTone => (TONES.includes(t as DayRailTone) ? (t as DayRailTone) : 'ok');
// Round to whole minutes first, so 9.999 reads 10:00, not 9:60.
const clockOf = (hour: number) => {
  const mins = Math.round(hour * 60);
  return formatClock(Math.floor(mins / 60) % 24, mins % 60);
};
const hourLabel = (h: number) => `${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`;

/** A planner-style column for one day. */
export function DayRail({ events, label, startHour = 8, endHour = 19, now: nowProp, timeZone = 'America/New_York', empty = 'Nothing scheduled today.', className }: DayRailProps) {
  // The clock starts after mount, so server and first client render match.
  const [clock, setClock] = useState<WeekTime | null>(null);
  useEffect(() => {
    if (nowProp !== undefined) return;
    setClock(nowIn(timeZone));
    const timer = setInterval(() => setClock(nowIn(timeZone)), 60_000);
    return () => clearInterval(timer);
  }, [nowProp, timeZone]);
  const now = nowProp !== undefined ? nowProp : clock;

  const list = [...events].filter((e) => Number.isFinite(e.start)).sort((a, b) => a.start - b.start);
  const from = Math.max(0, Math.min(startHour, ...list.map((e) => Math.floor(e.start))));
  const to = Math.min(24, Math.max(endHour, from + 1, ...list.map((e) => Math.ceil(e.end ?? e.start + 0.5))));
  const span = to - from;
  const at = (hour: number) => `${((Math.max(from, Math.min(to, hour)) - from) / span) * 100}%`;
  const hours = Array.from({ length: span + 1 }, (_, i) => from + i);
  const showNow = now && now.hour >= from && now.hour <= to;

  return (
    <section className={cx('gf-rail', className)} aria-label={label} style={{ ['--gf-rail-hours' as string]: span }}>
      {list.length === 0 && <p className="gf-rail__empty">{empty}</p>}
      <div className="gf-rail__body">
        <div className="gf-rail__grid" aria-hidden="true">
          {hours.map((h) => (
            <span key={h} style={{ top: at(h) }}>
              {hourLabel(h)}
            </span>
          ))}
        </div>
        <ol className="gf-rail__events">
          {list.map((e, i) => {
            const end = e.end ?? e.start + 0.5;
            const tone = toneOf(e.tone);
            const body = (
              <>
                <DashIcon name={e.icon || (tone === 'agent' ? 'bot' : 'clock')} />
                <span>
                  <time>{clockOf(e.start)}</time> <span className="gf-rail__title">{e.title}</span>
                </span>
              </>
            );
            return (
              <li key={i} className={`gf-rail__event gf-rail--${tone}`} style={{ top: at(e.start), height: `calc(${at(end)} - ${at(e.start)})` }}>
                {e.href ? <a href={e.href}>{body}</a> : body}
              </li>
            );
          })}
        </ol>
        {showNow && (
          <div className="gf-rail__now" aria-hidden="true" style={{ top: at(now.hour) }}>
            <b>now {clockOf(now.hour)}</b>
          </div>
        )}
      </div>
      {now && <p className="gf-visually-hidden">It is now {clockOf(now.hour)}.</p>}
    </section>
  );
}
