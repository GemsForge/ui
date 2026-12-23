// StatusTable's tone words (GemsForge/ui#149), kept out of the "use client" component module so a React
// Server Component (Lanes, or a page) can read them (GemsForge/ui#129).
import { DEFAULT_STATUS_LABELS, type StatusTone } from '../../internal/dashboard.js';

/** The kit's words, plus neutral. */
export const DEFAULT_TONE_WORDS: Record<StatusTone, string> = {
  ok: DEFAULT_STATUS_LABELS.ok.label,
  watch: DEFAULT_STATUS_LABELS.watch.label,
  broken: DEFAULT_STATUS_LABELS.broken.label,
  neutral: 'Proposed',
};
