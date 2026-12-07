// Icon (GemsForge/ui#8). Contract: contracts/Icon.contract.json. Decorative by default (aria-hidden);
// with a label it becomes an image with that name. Styled by @gemsforge/tokens .gf-icon.
import { createElement as h, forwardRef } from 'react';
import { cx } from '../../internal/cx.js';

/** A small graphic. Decorative unless `label` names it. */
export const Icon = forwardRef(function Icon({ label, size = 20, className, style, children, ...rest }, ref) {
  return h(
    'span',
    {
      ...rest,
      ref,
      className: cx('gf-icon', className),
      style: { width: size, height: size, ...style },
      ...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' }),
    },
    children,
  );
});
