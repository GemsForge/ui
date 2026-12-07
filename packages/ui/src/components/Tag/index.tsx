// Tag (GemsForge/ui#7). Contract: contracts/Tag.contract.json. Seeded from the tax client admin Badge
// (status label); styled by @gemsforge/tokens .gf-badge and .gf-tag. A tag is text, never a control:
// removable or selectable tags (active filters, a choice of categories) are TagGroup.
import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../internal/cx.js';

export type TagTone = 'neutral' | 'accent' | 'ok' | 'warn' | 'danger' | 'info';

export const TAG_TONES: ReadonlySet<TagTone> = new Set<TagTone>(['accent', 'ok', 'warn', 'danger', 'info']);

export interface TagProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** The label text. */
  children: ReactNode;
  tone?: TagTone;
}

/** A short status or category label. For removable filters use TagGroup. */
export const Tag = forwardRef<HTMLSpanElement, TagProps>(function Tag({ children, tone = 'neutral', className, ...rest }, ref) {
  return (
    <span {...rest} ref={ref} className={cx('gf-badge', 'gf-tag', TAG_TONES.has(tone) && `gf-badge--${tone}`, className)}>
      {children}
    </span>
  );
});
