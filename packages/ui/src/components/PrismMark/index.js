// PrismMark (GemsForge/ui#8). Contract: contracts/PrismMark.contract.json (extends Icon). The GemsForge
// gem in the G1 restrained spa style: a five-sided prism filled with the --prism-* hues. Static, no motion.
import { createElement as h, forwardRef } from 'react';
import { Icon } from '../Icon/index.js';
import { cx } from '../../internal/cx.js';

/** The small GemsForge gem. Decorative unless `label` names it. */
// `facets` names the cut. 'prism' is the only cut in v0 and is the base .gf-prism-mark, so it adds no
// modifier class; a new cut gets its own class here and in components.css.
export const PrismMark = forwardRef(function PrismMark({ facets = 'prism', size = 20, className, style, ...rest }, ref) {
  // The prism's facet ratio is fixed: 1.28 times as tall as it is wide.
  return h(Icon, { ...rest, ref, size, style: { height: Math.round(size * 1.28), ...style }, className: cx('gf-prism-mark', className) });
});
