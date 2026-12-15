// StepList (GemsForge/ui#120). Contract: contracts/StepList.contract.json. The dashboard kit's numbered
// steps (GemsForge/platform#105): each step has a number, a title, when it happens and who does it; the
// reader's own step is amber and says "You". Styled by @gemsforge/tokens .gf-steps.
import type { ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import { DashIcon } from '../../internal/dashboard.js';
import { TimeBadge } from '../TimeBadge/index.js';

export interface StepListStep {
  title: ReactNode;
  /** When it happens, shown as a time badge, for example "Every 2 hours". */
  when?: ReactNode;
  /** Who or what does it, for example "Scheduled task". */
  actor?: ReactNode;
  /** The reader does this step: amber number and a "Your step" note for assistive technology. */
  you?: boolean;
  /** Small labelled icons, for example the tools the step uses. */
  tags?: readonly { icon: string; label: ReactNode }[];
}

export interface StepListProps {
  steps: readonly StepListStep[];
  /** Accessible name of the list, for example "How a story ships". */
  label?: string;
  /** Heading level of each step's title. Default 3. */
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** A numbered sequence of steps. */
export function StepList({ steps, label, headingLevel = 3, className }: StepListProps) {
  const Heading = `h${[2, 3, 4].includes(headingLevel) ? headingLevel : 3}` as 'h3';
  return (
    <ol className={cx('gf-steps', className)} role="list" aria-label={label}>
      {steps.map((step, i) => (
        <li key={i} className={cx('gf-steps__step', step.you && 'gf-steps__step--you')}>
          <div className="gf-steps__top">
            <span className="gf-steps__num" aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <Heading className="gf-steps__title">
                <span className="gf-visually-hidden">Step {i + 1}: </span>
                {step.title}
                {step.you && <span className="gf-visually-hidden"> (your step)</span>}
              </Heading>
              {step.when && <TimeBadge>{step.when}</TimeBadge>}
            </div>
          </div>
          {(step.tags?.length || step.actor) && (
            <div className="gf-steps__tags">
              {step.tags?.map((tag, t) => (
                <span key={t} className="gf-steps__tag">
                  <DashIcon name={tag.icon} />
                  {tag.label}
                </span>
              ))}
              {step.actor && <span className="gf-steps__tag gf-steps__tag--actor">{step.actor}</span>}
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
