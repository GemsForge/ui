// Shared helpers for the dashboard cards (GemsForge/ui#151): day-first dates and safe links.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * A date, day first: "18 Dec 2026". Takes YYYY-MM-DD (or a longer ISO string starting with it) or a Date.
 * Anything else is returned as given (as text), so a page's own wording such as "Today" still shows.
 */
export function formatDayFirst(date: string | Date): string {
  if (date instanceof Date) {
    return Number.isNaN(date.getTime()) ? '' : `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date));
  if (!m) return String(date);
  const [, y, mo, d] = m;
  const month = MONTHS[Number(mo) - 1];
  if (!month || Number(d) < 1 || Number(d) > 31) return String(date);
  return `${Number(d)} ${month} ${y}`;
}

/** The machine-readable form for <time dateTime>, or undefined when the date isn't one. */
export function isoDate(date: string | Date): string | undefined {
  if (date instanceof Date) return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 10);
  const m = /^\d{4}-\d{2}-\d{2}/.exec(String(date));
  return m ? m[0] : undefined;
}

/** The URL when it is http: or https:, otherwise null, so javascript:, data: and the like never become links. */
export function safeHref(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  return /^https?:\/\/[^\s]+$/i.test(trimmed) ? trimmed : null;
}
