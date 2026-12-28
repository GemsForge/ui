import type { MessengerWords } from './words.js';

const startOfDay = (date: Date): number => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
/** Whole calendar days between a time and now, in the reader's time zone. */
const daysAgo = (date: Date, now: Date): number => Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);

const clock = (date: Date, locale?: string): string => date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
const day = (date: Date, now: Date, locale?: string): string =>
  date.toLocaleDateString(locale, { month: 'short', day: 'numeric', ...(date.getFullYear() !== now.getFullYear() && { year: 'numeric' }) });

/** For a list row: "9:42 AM", "Yesterday", "Dec 4". */
export function shortTime(iso: string, words: MessengerWords, locale?: string, now = new Date()): string {
  const date = new Date(iso);
  const days = daysAgo(date, now);
  return days === 0 ? clock(date, locale) : days === 1 ? words.yesterday : day(date, now, locale);
}

/** For a message: "Today, 9:42 AM", "Dec 4, 9:42 AM". */
export function fullTime(iso: string, words: MessengerWords, locale?: string, now = new Date()): string {
  const date = new Date(iso);
  const days = daysAgo(date, now);
  return `${days === 0 ? words.today : days === 1 ? words.yesterday : day(date, now, locale)}, ${clock(date, locale)}`;
}

/** The day something in the trash is deleted: "Jan 26". */
export const deletionDay = (deletedAt: string, trashDays: number, locale?: string, now = new Date()): string => day(new Date(Date.parse(deletedAt) + trashDays * 86_400_000), now, locale);

/** The start of a day picked in a date field ("2026-01-05"), in the reader's time zone, moved by `plus` days. */
export function dayStart(value: string, plus = 0): string | null {
  const [year, month, date] = value.split('-').map(Number);
  if (!year || !month || !date) return null;
  const start = new Date(year, month - 1, date + plus);
  return Number.isNaN(start.getTime()) ? null : start.toISOString();
}
