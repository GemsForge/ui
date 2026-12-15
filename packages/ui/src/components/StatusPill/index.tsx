// StatusPill (GemsForge/ui#120). Contract: contracts/StatusPill.contract.json. The dashboard kit's status
// pill (GemsForge/platform#105): icon, word and colour together, so status is never colour alone.
// Styled by @gemsforge/tokens .gf-status-pill.
import { DEFAULT_STATUS_LABELS, StatusPill as Pill, dashStatus, type DashStatus } from '../../internal/dashboard.js';

export interface StatusPillProps {
  /** ok, watch or broken. Anything else shows as watch. */
  status: DashStatus;
  /** The page's word for this status, for example "Always current". Defaults to the kit's word. */
  label?: string;
  className?: string;
}

/** A status as an icon and a word on a tinted pill. */
export function StatusPill({ status, label, className }: StatusPillProps) {
  const s = dashStatus(status);
  return <Pill status={s} label={label || DEFAULT_STATUS_LABELS[s].label} className={className} />;
}
