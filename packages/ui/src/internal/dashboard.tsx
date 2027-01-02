// Shared parts of the dashboard components (GemsForge/ui#98): the status trio and the line icons from
// the GemsForge dashboard kit (GemsForge/platform#105, approved by the owner 13 Dec 2026). Every status
// shows an icon, a word and a colour, and its lines differ by style (solid, dashed, dotted), so status is
// never carried by colour alone.
import type { ReactNode } from 'react';

/** The status trio. Pages rename the words for their subject; the icons and line styles stay. */
export type DashStatus = 'ok' | 'watch' | 'broken';

/** The plain-words name of a status and, for a key, what it means. */
export interface DashStatusLabel {
  /** Short word on pills and in the key, for example "Always current". */
  label: string;
  /** One sentence for the key explaining the status. */
  meaning?: ReactNode;
}

export const DASH_STATUSES: readonly DashStatus[] = ['ok', 'watch', 'broken'];

/** The kit's default words; each page should rename them for its subject. */
export const DEFAULT_STATUS_LABELS: Record<DashStatus, DashStatusLabel> = {
  ok: { label: 'On track', meaning: 'Working as it should. Nothing to do.' },
  watch: { label: 'Needs a look', meaning: 'Works, but can fall behind or needs a check soon.' },
  broken: { label: 'Broken', meaning: 'Not working or not reaching where it should. Needs a fix.' },
};

/** Line icons, 24x24, stroke only (the dashboard kit set). */
export const DASH_ICONS = {
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  unlink: '<path d="M9 17H7a5 5 0 0 1 0-10h2M15 7h2a5 5 0 0 1 4 8"/><path d="M3 3l18 18"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  alert: '<path d="M12 3 2 21h20z"/><path d="M12 10v4M12 18h.01"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 21a7 7 0 0 1 14 0"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14a5 5 0 0 1 5 5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  book: '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3"/><path d="M20 4v14h-7"/>',
  scale: '<path d="M12 3v18M5 21h14M6 7l-3 7a3 3 0 0 0 6 0zM18 7l-3 7a3 3 0 0 0 6 0zM5 7h14"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  heart: '<path d="M12 21s-7-4.5-9.5-9A5 5 0 0 1 12 6a5 5 0 0 1 9.5 6c-2.5 4.5-9.5 9-9.5 9z"/>',
  send: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
  plug: '<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/>',
  down: '<path d="M12 3v14M5 12l7 7 7-7"/>',
  save: '<path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M7 3v5h8M7 21v-7h10v7"/>',
  code: '<path d="m8 6-6 6 6 6M16 6l6 6-6 6"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9 17h6"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  tap: '<path d="M9 11V5a2 2 0 1 1 4 0v6M13 10a2 2 0 1 1 4 0v2M17 12a2 2 0 1 1 4 0v3a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3l-3-5a2 2 0 0 1 3-2l2 2"/>',
  q: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01"/>',
  idea: '<path d="M12 2a7 7 0 0 0-4 12.7V18h8v-3.3A7 7 0 0 0 12 2zM9 22h6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
} as const;

/** A name from the dashboard icon set. */
export type DashIconName = keyof typeof DASH_ICONS;

/** The icon each status shows next to its word. */
export const STATUS_ICON: Record<DashStatus, DashIconName> = { ok: 'check', watch: 'eye', broken: 'unlink' };

/** A decorative line icon; the text beside it carries the meaning. Unknown names show the question mark. */
export function DashIcon({ name }: { name: DashIconName | string }) {
  const body = (DASH_ICONS as Record<string, string>)[name] ?? DASH_ICONS.q;
  return <svg className="gf-dash-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: body }} />;
}

/** A status the page passed in; anything outside the trio reads as "needs a look", never as healthy. */
export const dashStatus = (status: unknown): DashStatus => (DASH_STATUSES.includes(status as DashStatus) ? (status as DashStatus) : 'watch');

/** The status pill: icon, word and colour. */
export function StatusPill({ status, label, icon, className }: { status: DashStatus; label: string; icon?: DashIconName; className?: string }) {
  return (
    <span className={`gf-status-pill gf-st-${status}${className ? ` ${className}` : ''}`}>
      <DashIcon name={icon ?? STATUS_ICON[status]} />
      {label}
    </span>
  );
}

/** Merges a page's words over the kit's defaults. */
export function statusLabels(custom?: Partial<Record<DashStatus, DashStatusLabel>>): Record<DashStatus, DashStatusLabel> {
  return {
    ok: { ...DEFAULT_STATUS_LABELS.ok, ...custom?.ok },
    watch: { ...DEFAULT_STATUS_LABELS.watch, ...custom?.watch },
    broken: { ...DEFAULT_STATUS_LABELS.broken, ...custom?.broken },
  };
}

// Notebook parts (GemsForge/ui#149): the trio plus neutral, for things that are neither good nor bad
// ("Proposed"). neutral has a plain border and no tint, and like the others it always shows a word.

/** ok, watch and broken, plus neutral (plain border, no tint). */
export type StatusTone = DashStatus | 'neutral';

export const STATUS_TONES: readonly StatusTone[] = ['ok', 'watch', 'broken', 'neutral'];

/** No tone is neutral; a tone outside the four reads as "needs a look", never as healthy. */
export const statusTone = (tone: unknown): StatusTone =>
  tone === undefined || tone === null || tone === '' ? 'neutral' : STATUS_TONES.includes(tone as StatusTone) ? (tone as StatusTone) : 'watch';
