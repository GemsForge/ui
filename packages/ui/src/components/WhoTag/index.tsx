// WhoTag (GemsForge/ui#120). Contract: contracts/WhoTag.contract.json. Who takes the next step: the owner
// (amber, person icon) or an agent (green, bot icon). Dashboard kit, GemsForge/platform#105.
// Styled by @gemsforge/tokens .gf-who.
import type { ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import { DashIcon } from '../../internal/dashboard.js';

export interface WhoTagProps {
  /** you: the reader acts. agent: an agent or automation acts. */
  tone?: 'you' | 'agent';
  /** The step, for example "approve the release". */
  children: ReactNode;
  /** The word before the step. Defaults to "You" or "An agent". */
  name?: string;
  className?: string;
}

/** Names who does the next step, and what it is. */
export function WhoTag({ tone = 'agent', children, name, className }: WhoTagProps) {
  const you = tone === 'you';
  return (
    <span className={cx('gf-who', you ? 'gf-who--you gf-st-watch' : 'gf-who--agent gf-st-ok', className)}>
      <DashIcon name={you ? 'user' : 'bot'} />
      {name || (you ? 'You' : 'An agent')}: {children}
    </span>
  );
}
