// SectionHeading (GemsForge/ui#120). Contract: contracts/SectionHeading.contract.json. A section's title
// with an icon badge and one line under it (dashboard kit, GemsForge/platform#105).
// Styled by @gemsforge/tokens .gf-section-heading.
import type { ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import { DashIcon } from '../../internal/dashboard.js';

export interface SectionHeadingProps {
  /** The section's title. */
  title: ReactNode;
  /** Icon name from the dashboard set. Default flag. */
  icon?: string;
  /** One line under the title saying what the section answers. */
  sub?: ReactNode;
  /** broken turns the badge coral, for a section about what is not working. */
  tone?: 'accent' | 'broken';
  /** Heading level. Default 2. */
  level?: 2 | 3 | 4;
  /** Id on the heading, so SectionNav and aria-labelledby can point at it. */
  id?: string;
  className?: string;
}

/** The heading that opens a dashboard section. */
export function SectionHeading({ title, icon = 'flag', sub, tone = 'accent', level = 2, id, className }: SectionHeadingProps) {
  const Heading = `h${[2, 3, 4].includes(level) ? level : 2}` as 'h2';
  return (
    <div className={cx('gf-section-heading', tone === 'broken' && 'gf-section-heading--broken', className)}>
      <div className="gf-section-heading__row">
        <span className="gf-section-heading__badge">
          <DashIcon name={icon} />
        </span>
        <Heading id={id} className="gf-section-heading__title">
          {title}
        </Heading>
      </div>
      {sub && <p className="gf-section-heading__sub">{sub}</p>}
    </div>
  );
}
