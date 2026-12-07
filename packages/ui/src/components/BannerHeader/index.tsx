// BannerHeader (GemsForge/ui#8). Contract: contracts/BannerHeader.contract.json (extends Card). A compact
// page introduction: prism mark, title, thin prism rule, one line of text, then actions and decorative art.
// variant featured is the forest band (signature S3, #66): full width on --dark, no glow or rounded corners, and
// (owner pick B4) a kicker with the gem above a large Georgia title, with no prism rule.
import { createElement, forwardRef, useId, type ReactNode } from 'react';
import { PrismMark } from '../PrismMark/index.js';
import type { CardProps } from '../Card/index.js';
import { cx } from '../../internal/cx.js';
import { LANDMARKS } from '../../internal/landmarks.js';

export interface BannerHeaderProps extends Omit<CardProps, 'variant'> {
  /** Shows the PrismMark: beside the title, or in the kicker in the forest band. */
  mark?: boolean;
  /** A short uppercase label above the title. In the forest band it carries the PrismMark. */
  kicker?: ReactNode;
  /** Buttons for the page, after the text. */
  actions?: ReactNode;
  /** Decorative artwork; hidden from assistive technology and on narrow screens. */
  art?: ReactNode;
  /**
   * raised (default): the compact glowing panel. featured: the forest band, a full-width green-black band
   * for the top of the page (pass it to AppShell's banner). The contract narrows Card to these two.
   */
  variant?: 'raised' | 'featured';
}

/** The page's introduction. Pass titleLevel 1 when it holds the page title. */
export const BannerHeader = forwardRef<HTMLElement, BannerHeaderProps>(function BannerHeader(
  { title, titleLevel = 2, hint, lead, mark = true, kicker, actions, art, as, className, children, variant = 'raised', ...rest },
  ref,
) {
  const titleId = useId();
  // As Card: a landmark only when a title names it; without a title it is a plain div with no heading.
  const Element = as ?? (title ? 'section' : 'div');
  const named = Boolean(title) && LANDMARKS.has(Element);
  const Heading = `h${[1, 2, 3, 4].includes(titleLevel) ? titleLevel : 2}` as 'h2';
  // Any value outside the contract's two falls back to raised.
  const band = variant === 'featured';
  // createElement types the ref for any HTML element, so the element can vary without a cast.
  return createElement(
    Element,
    { ...rest, ref, className: cx('gf-card', band ? 'gf-card--featured' : 'gf-card--glow', 'gf-banner', band && 'gf-banner--band', className), 'aria-labelledby': named ? titleId : undefined },
    <div className="gf-banner__text">
      {/* The band (B4) keeps the gem small, in the kicker; the panel keeps it beside the title. */}
      {(kicker || (band && mark)) && (
        // With no kicker text the row holds only the decorative gem, so it is hidden rather than read as blank.
        <p className="gf-banner__kicker" aria-hidden={kicker ? undefined : true}>
          {band && mark && <PrismMark size={11} />}
          {kicker}
        </p>
      )}
      {(title || (mark && !band)) && (
        <div className="gf-banner__titlebar">
          {mark && !band && <PrismMark size={22} />}
          {title && (
            <Heading id={titleId} className="gf-banner__title">
              {title}
            </Heading>
          )}
        </div>
      )}
      {!band && <span className="gf-accent-rule" aria-hidden="true" />}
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
