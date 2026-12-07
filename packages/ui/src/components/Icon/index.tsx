// Icon (GemsForge/ui#8). Contract: contracts/Icon.contract.json. Decorative by default (aria-hidden);
// with a label it becomes an image with that name. Styled by @gemsforge/tokens .gf-icon.
import { forwardRef, type HTMLAttributes } from 'react';
import { cx } from '../../internal/cx.js';

export interface IconProps extends HTMLAttributes<HTMLSpanElement> {
  /** Makes the icon meaningful: role=img with this name. */
  label?: string;
  /** Width and height in px. */
  size?: number;
}

/** A small graphic. Decorative unless `label` names it. */
export const Icon = forwardRef<HTMLSpanElement, IconProps>(function Icon({ label, size = 20, className, style, children, ...rest }, ref) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const };
  return (
    <span {...rest} ref={ref} className={cx('gf-icon', className)} style={{ width: size, height: size, ...style }} {...a11y}>
      {children}
    </span>
  );
});
