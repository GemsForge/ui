// GlowCard (GemsForge/ui#8). Contract: contracts/GlowCard.contract.json (extends Card). The G1 soft
// glow surface; `accent` adds the thin prism rule along the top. Everything else is Card.
import { forwardRef } from 'react';
import { Card, type CardProps } from '../Card/index.js';
import { cx } from '../../internal/cx.js';

export interface GlowCardProps extends Omit<CardProps, 'variant'> {
  /** Adds the thin prism rule along the top edge. */
  accent?: boolean;
  /** Narrowed to raised by the contract; any other value is ignored. */
  variant?: 'raised';
}

/** A Card with the GemsForge soft glow. */
export const GlowCard = forwardRef<HTMLElement, GlowCardProps>(function GlowCard({ accent = false, className, variant: _variant, ...rest }, ref) {
  return <Card {...rest} ref={ref} variant="raised" className={cx('gf-card--glow', accent && 'gf-card--accent', className)} />;
});
