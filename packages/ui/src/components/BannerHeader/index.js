// BannerHeader (GemsForge/ui#8). Contract: contracts/BannerHeader.contract.json (extends Card). A compact
// page introduction: prism mark, title, thin prism rule, one line of text, then actions and decorative art.
import { createElement as h, forwardRef, useId } from 'react';
import { PrismMark } from '../PrismMark/index.js';
import { cx } from '../../internal/cx.js';
import { LANDMARKS } from '../../internal/landmarks.js';

/** The page's introduction. Pass titleLevel 1 when it holds the page title. */
export const BannerHeader = forwardRef(function BannerHeader(
  { title, titleLevel = 2, hint, lead, mark = true, actions, art, as, className, children, variant, ...rest },
  ref,
) {
  const titleId = useId();
  const level = [1, 2, 3, 4].includes(titleLevel) ? titleLevel : 2;
  // As Card: a landmark only when a title names it; without a title it is a plain div with no heading.
  const element = as ?? (title ? 'section' : 'div');
  const named = title && LANDMARKS.has(element);
  return h(
    element,
    { ...rest, ref, className: cx('gf-card', 'gf-card--glow', 'gf-banner', className), 'aria-labelledby': named ? titleId : undefined },
    h(
      'div',
      { className: 'gf-banner__text' },
      (title || mark) &&
        h(
          'div',
          { className: 'gf-banner__titlebar' },
          mark && h(PrismMark, { size: 22 }),
          title && h(`h${level}`, { id: titleId, className: 'gf-banner__title' }, title),
        ),
      h('span', { className: 'gf-accent-rule', 'aria-hidden': 'true' }),
      hint && h('p', { className: 'gf-hint' }, hint),
      lead && h('p', { className: 'gf-banner__lead' }, lead),
      children,
    ),
    actions && h('div', { className: 'gf-banner__actions' }, actions),
    art && h('div', { className: 'gf-banner__art', 'aria-hidden': 'true' }, art),
  );
});
