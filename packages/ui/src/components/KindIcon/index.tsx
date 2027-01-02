// KindIcon (GemsForge/ui#301). Contract: contracts/KindIcon.contract.json. An icon on a colored tile, one color for
// each kind of thing. Decorative: for a heading or a flow map step, not a table cell or a card. Styled by @gemsforge/tokens .gf-kind-icon.
import { cx } from '../../internal/cx.js';
import { DashIcon, type DashIconName } from '../../internal/dashboard.js';

/** The kind colors. They never mean a status. */
export type KindColor = 'blue' | 'purple' | 'orange' | 'mint' | 'gold' | 'gray';

export const KIND_COLORS: readonly KindColor[] = ['blue', 'purple', 'orange', 'mint', 'gold', 'gray'];

export interface KindIconProps {
  /** Icon name from the dashboard set. */
  icon: DashIconName;
  /** One color for each kind, the same everywhere in an app. */
  color?: KindColor;
  className?: string;
}

/** A colored icon tile for a kind of thing. */
export function KindIcon({ icon, color = 'gray', className }: KindIconProps) {
  return (
    <span className={cx('gf-kind-icon', `gf-kind-${KIND_COLORS.includes(color) ? color : 'gray'}`, className)} aria-hidden="true">
      <DashIcon name={icon} />
    </span>
  );
}
