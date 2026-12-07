// GlowCard (GemsForge/ui#8). Contract: contracts/GlowCard.contract.json (extends Card). The G1 soft
// glow surface; `accent` adds the thin prism rule along the top. Everything else is Card.
import { createElement as h, forwardRef } from 'react';
import { Card } from '../Card/index.js';
import { cx } from '../../internal/cx.js';

/** A Card with the GemsForge soft glow. */
export const GlowCard = forwardRef(function GlowCard({ accent = false, className, variant, ...rest }, ref) {
  return h(Card, { ...rest, ref, variant: 'raised', className: cx('gf-card--glow', accent && 'gf-card--accent', className) });
});
