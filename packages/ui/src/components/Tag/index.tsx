// Tag (GemsForge/ui#7). Contract: contracts/Tag.contract.json. Seeded from the tax client admin Badge
// (status label) and Chip (removable filter); styled by @gemsforge/tokens .gf-badge and .gf-tag.
import { forwardRef, type HTMLAttributes } from 'react';
import { cx } from '../../internal/cx.js';

export type TagTone = 'neutral' | 'accent' | 'ok' | 'warn' | 'danger' | 'info';

const TONES = new Set<TagTone>(['accent', 'ok', 'warn', 'danger', 'info']);

export interface TagProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The label text. */
  children: string;
  tone?: TagTone;
  /** Makes the tag a removable filter: it renders as a button that calls this. */
  onRemove?: () => void;
  /** Accessible name of a removable tag; defaults to "Remove <text>". */
  removeLabel?: string;
}

/** A short label. With onRemove it becomes a button that removes it (an active filter). */
export const Tag = forwardRef<HTMLElement, TagProps>(function Tag({ children, tone = 'neutral', onRemove, removeLabel, className, ...rest }, ref) {
  const cls = cx('gf-badge', 'gf-tag', TONES.has(tone) && `gf-badge--${tone}`, onRemove && 'gf-tag--removable', className);
  if (!onRemove) {
    return (
      <span {...rest} ref={ref as never} className={cls}>
        {children}
      </span>
    );
  }
  return (
    <button {...rest} ref={ref as never} type="button" className={cls} aria-label={removeLabel ?? `Remove ${children}`} onClick={() => onRemove()}>
      {children}
      <span aria-hidden="true">×</span>
    </button>
  );
});
