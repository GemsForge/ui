// Tag (GemsForge/ui#7). Contract: contracts/Tag.contract.json. Seeded from the tax client admin Badge
// (status label) and Chip (removable filter); styled by @gemsforge/tokens .gf-badge and .gf-tag.
import { forwardRef, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import { cx } from '../../internal/cx.js';

export type TagTone = 'neutral' | 'accent' | 'ok' | 'warn' | 'danger' | 'info';

const TONES = new Set<TagTone>(['accent', 'ok', 'warn', 'danger', 'info']);

export interface TagProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The label text; keep it a string or number. Other content needs removeLabel on a removable tag. */
  children: ReactNode;
  tone?: TagTone;
  /** Makes the tag a removable filter: it renders as a button that calls this. */
  onRemove?: () => void;
  /** Accessible name of a removable tag; defaults to "Remove <text>" when the text is a string or number. */
  removeLabel?: string;
  /** On a removable tag: dims it and ignores presses. */
  disabled?: boolean;
}

// The default name "Remove <text>" only works when the text is a string or number; anything else
// (an element, an array) would read "Remove [object Object]", so it needs removeLabel.
function nameFor(children: ReactNode, removeLabel: string | undefined): string {
  if (removeLabel !== undefined) return removeLabel;
  if (typeof children === 'string' || typeof children === 'number') return `Remove ${children}`;
  if (typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production') {
    console.warn('Tag: a removable tag whose text is not a string or number needs removeLabel; it is named "Remove" for now.');
  }
  return 'Remove';
}

/** A short label. With onRemove it becomes a button that removes it (an active filter). */
export const Tag = forwardRef<HTMLElement, TagProps>(function Tag({ children, tone = 'neutral', onRemove, removeLabel, disabled, className, ...rest }, ref) {
  const cls = cx('gf-badge', 'gf-tag', TONES.has(tone) && `gf-badge--${tone}`, onRemove && 'gf-tag--removable', className);
  if (!onRemove) {
    return (
      <span {...rest} ref={ref as Ref<HTMLSpanElement>} className={cls}>
        {children}
      </span>
    );
  }
  return (
    <button
      {...rest}
      ref={ref as Ref<HTMLButtonElement>}
      type="button"
      className={cls}
      disabled={disabled}
      aria-label={nameFor(children, removeLabel)}
      onClick={() => onRemove()}
    >
      {children}
      <span aria-hidden="true">×</span>
    </button>
  );
});
