// BannerHeader (GemsForge/ui#8). Contract: contracts/BannerHeader.contract.json (extends Card). A compact
// page introduction: prism mark, title, thin prism rule, one line of text, then actions and decorative art.
import { createElement, forwardRef, useId, type ReactNode } from 'react';
import { PrismMark } from '../PrismMark/index.js';
import type { CardProps } from '../Card/index.js';
import { cx } from '../../internal/cx.js';
import { LANDMARKS } from '../../internal/landmarks.js';

export interface BannerHeaderProps extends Omit<CardProps, 'variant'> {
  /** Shows the PrismMark beside the title. */
  mark?: boolean;
  /** Buttons for the page, after the text. */
  actions?: ReactNode;
  /** Decorative artwork; hidden from assistive technology and on narrow screens. */
  art?: ReactNode;
  /** Narrowed to raised by the contract; any other value is ignored. */
  variant?: 'raised';
}

/** The page's introduction. Pass titleLevel 1 when it holds the page title. */
export const BannerHeader = forwardRef<HTMLElement, BannerHeaderProps>(function BannerHeader(
  { title, titleLevel = 2, hint, lead, mark = true, actions, art, as, className, children, variant: _variant, ...rest },
  ref,
) {
  const titleId = useId();
  // As Card: a landmark only when a title names it; without a title it is a plain div with no heading.
  const Element = as ?? (title ? 'section' : 'div');
  const named = Boolean(title) && LANDMARKS.has(Element);
  const Heading = `h${[1, 2, 3, 4].includes(titleLevel) ? titleLevel : 2}` as 'h2';
  // createElement types the ref for any HTML element, so the element can vary without a cast.
  return createElement(
    Element,
    { ...rest, ref, className: cx('gf-card', 'gf-card--glow', 'gf-banner', className), 'aria-labelledby': named ? titleId : undefined },
    <div className="gf-banner__text">
      {(title || mark) && (
        <div className="gf-banner__titlebar">
          {mark && <PrismMark size={22} />}
          {title && (
            <Heading id={titleId} className="gf-banner__title">
              {title}
            </Heading>
          )}
        </div>
      )}
      <span className="gf-accent-rule" aria-hidden="true" />
      {hint && <p className="gf-hint">{hint}</p>}
      {lead && <p className="gf-banner__lead">{lead}</p>}
      {children}
    </div>,
    actions && <div className="gf-banner__actions">{actions}</div>,
    art && (
      <div className="gf-banner__art" aria-hidden="true">
        {art}
      </div>
    ),
  );
});
