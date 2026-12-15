// Time helpers for the dashboard components (GemsForge/ui#120), matching the dashboard kit's clock, dur and
// day().next (GemsForge/platform skills/gemsforge-visuals/dashboard/kit.js). Pure, so pages and tests can use them.
import type { DashStatus } from './dashboard.js';

/** A time of day as [hour 0-23, minute 0-59]. */
export type ClockTime = readonly [hour: number, minute: number];

/** A point in the week: weekday (0 = Sunday) and hour of the day with minutes as a fraction (13.5 = 1:30 PM). */
export interface WeekTime {
  day: number;
  hour: number;
}

/** One lane of a day timeline: something that runs at set times. */
export interface TimelineLane {
  name: string;
  /** Icon name from the dashboard set. Default clock. */
  icon?: string;
  status: DashStatus;
  /** A short line under the name, for example "Runs fine". */
  note?: string;
  times: readonly ClockTime[];
  /** Weekdays it runs on (0 = Sunday). Leave out for every day. */
  days?: readonly number[];
}

/** A lane's next run, as hours from now. */
export interface NextRun {
  name: string;
  icon?: string;
  status: DashStatus;
  hours: number;
}

/** "8:39 AM" for an hour (0-23) and minute. */
export function formatClock(hour: number, minute = 0): string {
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour % 24 < 12 ? 'AM' : 'PM'}`;
}

/** "45m", "1h 31m" or "2d 3h" for a number of hours; anything that isn't a time ahead is "Not scheduled". */
export function formatDuration(hours: number): string {
  if (!Number.isFinite(hours) || hours < 0) return 'Not scheduled';
  const minutes = Math.round(hours * 60);
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  const rounded = Math.round(minutes / 60);
  return `${Math.floor(rounded / 24)}d ${rounded % 24}h`;
}

/** The weekday and hour right now in a time zone (default the owner's, America/New_York). */
export function nowIn(timeZone = 'America/New_York', now: Date = new Date()): WeekTime {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: 'numeric', weekday: 'short', hourCycle: 'h23' }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '0';
  return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday')), hour: Number(get('hour')) + Number(get('minute')) / 60 };
}

/** Each lane's next run after `now`, soonest first. Lanes with no time ahead in the coming week are left out. */
export function nextRuns(lanes: readonly TimelineLane[], now: WeekTime): NextRun[] {
  return lanes
    .map((lane) => {
      let best = Infinity;
      for (let offset = 0; offset < 8; offset++) {
        const day = (now.day + offset) % 7;
        if (lane.days && !lane.days.includes(day)) continue;
        for (const [h, m] of lane.times) {
          const t = offset * 24 + h + m / 60 - now.hour;
          if (t > 0 && t < best) best = t;
        }
      }
      return { name: lane.name, icon: lane.icon, status: lane.status, hours: best };
    })
    .filter((run) => Number.isFinite(run.hours))
    .sort((a, b) => a.hours - b.hours);
}
