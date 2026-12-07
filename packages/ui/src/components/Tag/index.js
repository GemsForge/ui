// Tag (GemsForge/ui#7). Contract: contracts/Tag.contract.json. Seeded from the tax client admin Badge
// (status label); styled by @gemsforge/tokens .gf-badge and .gf-tag. A tag is text, never a control:
// removable or selectable tags (active filters, a choice of categories) are TagGroup.
import { createElement as h, forwardRef } from 'react';
import { cx } from '../../internal/cx.js';

const TONES = new Set(['accent', 'ok', 'warn', 'danger', 'info']);

/** A short status or category label. For removable filters use TagGroup. */
export const Tag = forwardRef(function Tag({ children, tone = 'neutral', className, ...rest }, ref) {
  return h('span', { ...rest, ref, className: cx('gf-badge', 'gf-tag', TONES.has(tone) && `gf-badge--${tone}`, className) }, children);
});
