// FlowMap (GemsForge/ui#301). Contract: contracts/FlowMap.contract.json. Explains how something works as boxes joined by
// arrows, each with an icon, a few words and who does it. Styled by @gemsforge/tokens .gf-flow-map.
import type { ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import type { DashIconName } from '../../internal/dashboard.js';
import { KindIcon, type KindColor } from '../KindIcon/index.js';

export interface FlowMapStep {
  /** A few words, for example "Papers come in". */
  title: ReactNode;
  icon: DashIconName;
  color?: KindColor;
  /** Who does it, for example "Client" or "Automatic". */
  who: ReactNode;
  /** The reader does this step: an amber tag. */
  you?: boolean;
  /** One short line, only when the title isn't enough. */
  note?: ReactNode;
}

export interface FlowMapProps {
  /** Accessible name, for example "How a return gets filed". */
  label: string;
  /** Three to five steps, in order. */
  steps: readonly FlowMapStep[];
  className?: string;
}

/** Steps in order, joined by arrows, with who does each one. */
export function FlowMap({ label, steps, className }: FlowMapProps) {
  return (
    <div className={cx('gf-flow-map', className)}>
      <ol className="gf-flow-map__steps" role="list" aria-label={label}>
        {steps.map((s, i) => (
          <li key={i} className="gf-flow-map__step">
            <KindIcon icon={s.icon} color={s.color} />
            <span className="gf-flow-map__title">
              <span className="gf-visually-hidden">Step {i + 1}: </span>
              {s.title}
            </span>
            {s.note && <span className="gf-flow-map__note">{s.note}</span>}
            <span className={cx('gf-flow-map__who', s.you && 'gf-flow-map__who--you')}>
              <span className="gf-visually-hidden">Done by: </span>
              {s.who}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
