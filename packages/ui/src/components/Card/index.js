// Card (GemsForge/ui#7). Contract: contracts/Card.contract.json. Seeded from the tax client admin Card
// (title, hint, lead, quiet); styled by @gemsforge/tokens .gf-card.
import { createElement as h, forwardRef, useId } from 'react';
import { cx } from '../../internal/cx.js';
import { LANDMARKS } from '../../internal/landmarks.js';

const VARIANT_CLASS = { raised: '', quiet: 'gf-card--quiet', featured: 'gf-card--featured' };

/** A panel that groups content under an optional heading. */
export const Card = forwardRef(function Card(
  { title, titleLevel = 2, hint, lead, variant = 'raised', as, className, children, ...rest },
  ref,
) {
  const titleId = useId();
  const element = as ?? (title ? 'section' : 'div');
  const named = title && LANDMARKS.has(element);
  return h(
    element,
    {
      ...rest,
      ref,
      className: cx('gf-card', VARIANT_CLASS[variant], className),
      'aria-labelledby': named ? titleId : undefined,
    },
    title && h(`h${[1, 2, 3, 4].includes(titleLevel) ? titleLevel : 2}`, { id: titleId, className: 'gf-card__title' }, title),
    hint && h('p', { className: 'gf-hint' }, hint),
    lead && h('p', { className: 'gf-lead' }, lead),
    children,
  );
});
