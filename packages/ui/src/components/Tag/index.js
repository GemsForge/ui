// Tag (GemsForge/ui#7). Contract: contracts/Tag.contract.json. Seeded from the tax client admin Badge
// (status label) and Chip (removable filter); styled by @gemsforge/tokens .gf-badge and .gf-tag.
import { createElement as h, forwardRef } from 'react';
import { cx } from '../../internal/cx.js';

const TONES = new Set(['accent', 'ok', 'warn', 'danger', 'info']);

// The default name "Remove <text>" only works when the text is a string or number; anything else
// (an element, an array) would read "Remove [object Object]", so it needs removeLabel.
function nameFor(children, removeLabel) {
  if (removeLabel !== undefined) return removeLabel;
  if (typeof children === 'string' || typeof children === 'number') return `Remove ${children}`;
  if (typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production') {
    console.warn('Tag: a removable tag whose text is not a string or number needs removeLabel; it is named "Remove" for now.');
  }
  return 'Remove';
}

/** A short label. With onRemove it becomes a button that removes it (an active filter). */
export const Tag = forwardRef(function Tag({ children, tone = 'neutral', onRemove, removeLabel, className, ...rest }, ref) {
  const cls = cx('gf-badge', 'gf-tag', TONES.has(tone) && `gf-badge--${tone}`, onRemove && 'gf-tag--removable', className);
  if (!onRemove) return h('span', { ...rest, ref, className: cls }, children);
  return h(
    'button',
    { ...rest, ref, type: 'button', className: cls, 'aria-label': nameFor(children, removeLabel), onClick: () => onRemove() },
    children,
    h('span', { 'aria-hidden': 'true' }, '×'),
  );
});
