// Card (GemsForge/ui#7). Contract: contracts/Card.contract.json. Seeded from the tax client admin Card
// (title, hint, lead, quiet); styled by @gemsforge/tokens .gf-card.
import { createElement, forwardRef, useId, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import { LANDMARKS } from '../../internal/landmarks.js';

export type CardVariant = 'raised' | 'quiet' | 'featured';
export type CardElement = 'section' | 'article' | 'div' | 'li';

const VARIANT_CLASS: Record<CardVariant, string> = { raised: '', quiet: 'gf-card--quiet', featured: 'gf-card--featured' };

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** The card's heading. */
  title?: ReactNode;
  /** Heading level of the title; 1 only for a page's own title. */
  titleLevel?: 1 | 2 | 3 | 4;
  /** One line under the title explaining the card. */
  hint?: ReactNode;
  /** A longer intro paragraph under the title. */
  lead?: ReactNode;
  variant?: CardVariant;
  /** Element override, for example article for a listing or li inside a list. */
  as?: CardElement;
}

/** A panel that groups content under an optional heading. */
export const Card = forwardRef<HTMLElement, CardProps>(function Card(
  { title, titleLevel = 2, hint, lead, variant = 'raised', as, className, children, ...rest },
  ref,
) {
  const titleId = useId();
  const Element = as ?? (title ? 'section' : 'div');
  const named = Boolean(title) && LANDMARKS.has(Element);
  const Heading = `h${[1, 2, 3, 4].includes(titleLevel) ? titleLevel : 2}` as 'h2';
  // createElement types the ref for any HTML element, so the element can vary without a cast.
  return createElement(
    Element,
    { ...rest, ref, className: cx('gf-card', VARIANT_CLASS[variant], className), 'aria-labelledby': named ? titleId : undefined },
    title && (
      <Heading id={titleId} className="gf-card__title">
        {title}
      </Heading>
    ),
    hint && <p className="gf-hint">{hint}</p>,
    lead && <p className="gf-lead">{lead}</p>,
    children,
  );
});
