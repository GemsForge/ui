// RenewalCountdown's date helpers (GemsForge/ui#98), kept out of the "use client" component module so a
// React Server Component can call them (GemsForge/ui#129).
import type { RenewalLevel, RenewalState, RenewalThresholds } from './index.js';

export const DEFAULT_RENEWAL_THRESHOLDS: RenewalThresholds = { watch: 21, broken: 7 };

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const dayMs = 864e5;
const utc = (d: string) => Date.parse(`${d}T00:00:00Z`);

/**
 * True only for a real calendar date in YYYY-MM-DD form. `Date.parse` rolls impossible dates over
 * (2027-02-30 becomes March 2), so the parsed date must print back as the same string.
 */
export function isCalendarDate(value: string | null | undefined): value is string {
  if (!value || !ISO.test(value)) return false;
  const t = utc(value);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === value;
}

/** Today's date (YYYY-MM-DD) in a time zone, so the count changes at local midnight, not UTC. */
export function todayIn(timeZone = 'America/New_York', now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** Days left, status and cancel-by date for a renewal on `date` (YYYY-MM-DD), counted from `today`. */
export function renewalStatus(date: string | null | undefined, today: string, thresholds: RenewalThresholds = DEFAULT_RENEWAL_THRESHOLDS): RenewalState {
  if (!isCalendarDate(date) || !isCalendarDate(today)) return { days: null, level: 'unknown', cancelBy: null };
  const days = Math.round((utc(date) - utc(today)) / dayMs);
  if (days < 0) return { days, level: 'past', cancelBy: null };
  const level: RenewalLevel = days <= thresholds.broken ? 'broken' : days <= thresholds.watch ? 'watch' : 'ok';
  const cancelBy = days >= 1 ? new Date(utc(date) - dayMs).toISOString().slice(0, 10) : null;
  return { days, level, cancelBy };
}

/** "Wed, Jan 6, 2027" for a YYYY-MM-DD date, without a time-zone shift. */
export function formatRenewalDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}
