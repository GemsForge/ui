// RenewalCountdown (GemsForge/ui#98). Contract: contracts/RenewalCountdown.contract.json. Adopted from the
// subscription renewal cards on the owner's "AI Workspace Jobs and Roles" dashboard, in the dashboard kit
// look (GemsForge/platform#105): days left as a big number, a status that gets louder as the day gets
// closer, and the last day to cancel. The date is data; the page decides where a changed date is saved.
// Styled by @gemsforge/tokens .gf-renewal.
import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import { DashIcon, STATUS_ICON, type DashStatus } from '../../internal/dashboard.js';
import { Button } from '../Button/index.js';

/** ok: more than `watch` days left; watch: `watch` days or fewer; broken: `broken` days or fewer. */
export type RenewalLevel = DashStatus | 'unknown' | 'past';

export interface RenewalThresholds {
  /** Days left at or below which the renewal needs a look. Default 21 (3 weeks). */
  watch: number;
  /** Days left at or below which it is urgent. Default 7 (one week). */
  broken: number;
}

export interface RenewalState {
  /** Whole days from `today` to the renewal date, or null without a valid date. */
  days: number | null;
  level: RenewalLevel;
  /** The day before the renewal date (YYYY-MM-DD), the last day to cancel; null without a future date. */
  cancelBy: string | null;
}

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

const WORD: Record<RenewalLevel, string> = { ok: 'Plenty of time', watch: 'Coming up', broken: 'This week', unknown: 'Date needed', past: 'Check the date' };
const ICON: Record<RenewalLevel, string> = { ...STATUS_ICON, unknown: 'q', past: 'alert' };

export interface RenewalCountdownProps {
  /** What renews, for example "Sample Pro plan". */
  name: string;
  /** Renewal date, YYYY-MM-DD. Leave empty when it isn't known yet. */
  date?: string | null;
  /** Plan or price line, for example "Pro, monthly". */
  plan?: string;
  /** The date is a guess; shows an "Estimated date" tag. */
  estimated?: boolean;
  /** cancel shows the last day to cancel; keep doesn't. */
  goal?: 'cancel' | 'keep';
  /** Where to manage billing. */
  manageHref?: string;
  /** Text of that link. */
  manageLabel?: string;
  /** One short note. */
  note?: ReactNode;
  /** Today's date, YYYY-MM-DD. Defaults to today in `timeZone`, updated every hour. */
  today?: string;
  /** Time zone for "today". Default America/New_York (the owner's). */
  timeZone?: string;
  thresholds?: RenewalThresholds;
  /** Shows a date field and Save button; called with the new YYYY-MM-DD date. */
  onDateChange?: (date: string) => void;
  /** An error from the page about the date, for example "Could not save. Try again." Shown under the field. */
  dateError?: string;
  /** Heading level of the name. */
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** A countdown card for one subscription renewal. */
export function RenewalCountdown({
  name,
  date,
  plan,
  estimated = false,
  goal = 'keep',
  manageHref,
  manageLabel = 'Open billing',
  note,
  today: todayProp,
  timeZone = 'America/New_York',
  thresholds = DEFAULT_RENEWAL_THRESHOLDS,
  onDateChange,
  dateError,
  headingLevel = 3,
  className,
}: RenewalCountdownProps) {
  const uid = useId();
  const [clock, setClock] = useState(() => todayIn(timeZone));
  useEffect(() => {
    if (todayProp) return;
    setClock(todayIn(timeZone));
    const t = setInterval(() => setClock(todayIn(timeZone)), 36e5);
    return () => clearInterval(t);
  }, [todayProp, timeZone]);
  const today = todayProp ?? clock;
  const { days, level, cancelBy } = renewalStatus(date, today, thresholds);
  const [draft, setDraft] = useState(date ?? '');
  useEffect(() => setDraft(date ?? ''), [date]);
  const [localError, setError] = useState('');
  const error = localError || dateError || '';

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!draft) {
      setError('Pick a date first.');
      return;
    }
    if (!isCalendarDate(draft)) {
      setError('That date does not exist. Pick a real date.');
      return;
    }
    setError('');
    onDateChange?.(draft);
  };

  const Heading = `h${[2, 3, 4].includes(headingLevel) ? headingLevel : 3}` as 'h3';
  const pct = days == null || days < 0 ? 0 : Math.max(4, Math.min(100, 100 - (days / 31) * 100));

  return (
    <section className={cx('gf-renewal', `gf-renewal--${level}`, level !== 'unknown' && level !== 'past' && `gf-st-${level}`, className)} aria-labelledby={`${uid}-h`}>
      <Heading id={`${uid}-h`} className="gf-renewal__name">
        <DashIcon name="cal" />
        {name}
      </Heading>
      <span className={cx('gf-status-pill', `gf-renewal__pill--${level}`, level !== 'unknown' && level !== 'past' && `gf-st-${level}`)}>
        <DashIcon name={ICON[level]} />
        {WORD[level]}
      </span>
      <p className="gf-renewal__big">
        {days == null ? (
          <>
            <b>?</b> <span>date needed</span>
          </>
        ) : days < 0 ? (
          <>
            <b>0</b> <span>renewal date has passed</span>
          </>
        ) : (
          <>
            <b>{days}</b> <span>{days === 1 ? 'day' : 'days'} left</span>
          </>
        )}
      </p>
      {days != null && days >= 0 && (
        <div className="gf-renewal__bar" role="img" aria-label={`${days} ${days === 1 ? 'day' : 'days'} left`}>
          <i style={{ width: `${pct}%` }} />
        </div>
      )}
      <ul className="gf-renewal__tags">
        {date && days != null && <li>Renews {formatRenewalDate(date)}</li>}
        {estimated && <li className="gf-renewal__est">Estimated date</li>}
        {plan && <li>{plan}</li>}
        {goal === 'cancel' && cancelBy && (
          <li className="gf-renewal__cancel">
            <DashIcon name="x" />
            Cancel by {formatRenewalDate(cancelBy)}
          </li>
        )}
      </ul>
      {(note || manageHref) && (
        <p className="gf-renewal__note">
          {note}
          {note && manageHref ? ' ' : null}
          {manageHref && <a href={manageHref}>{manageLabel}</a>}
        </p>
      )}
      {onDateChange && (
        <form className="gf-renewal__form" onSubmit={submit} noValidate>
          <label className="gf-renewal__label" htmlFor={`${uid}-d`}>
            Renewal date
          </label>
          <input
            id={`${uid}-d`}
            className="gf-input"
            type="date"
            value={draft}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${uid}-e` : undefined}
            onChange={(e) => setDraft(e.target.value)}
          />
          <Button type="submit">Save date</Button>
          {error && (
            <p id={`${uid}-e`} className="gf-renewal__error" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
