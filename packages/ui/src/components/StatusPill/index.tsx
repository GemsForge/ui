// StatusPill (GemsForge/ui#120). Contract: contracts/StatusPill.contract.json. The dashboard kit's status
// pill (GemsForge/platform#105): icon, word and colour together, so status is never colour alone.
// Styled by @gemsforge/tokens .gf-status-pill.
import { cx } from '../../internal/cx.js';
import { DEFAULT_STATUS_LABELS, StatusPill as Pill, dashStatus, type DashIconName, type DashStatus } from '../../internal/dashboard.js';

export interface StatusPillProps {
  /** ok, watch or broken. Anything else shows as watch. */
  status: DashStatus;
  /** The page's word for this status, for example "Always current". Defaults to the kit's word. */
  label?: string;
  /** Icon name from the dashboard set, when the status's own icon doesn't suit the word, for example clock for "Late". */
  icon?: DashIconName;
  /** solid: a full-strength label, for a table or card where status should stand out. Default tint. */
  fill?: 'tint' | 'solid';
  /** compact: the dense notebook size (14px text, one-line chips, 24px targets). Same as .gf-compact on a container. Default default. */
  density?: 'default' | 'compact';
  className?: string;
}

/** A status as an icon and a word on a tinted pill. */
export function StatusPill({ status, label, icon, fill = 'tint', density = 'default', className }: StatusPillProps) {
  const s = dashStatus(status);
  return <Pill status={s} label={label || DEFAULT_STATUS_LABELS[s].label} icon={icon} className={cx(fill === 'solid' && 'gf-status-pill--solid', density === 'compact' && 'gf-compact', className) || undefined} />;
}
