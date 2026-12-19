// MeterCard (GemsForge/ui#151). Contract: contracts/MeterCard.contract.json. How full something is: a name,
// "used of total" in words and as a bar, and a state line ("2 slots free", "Near limit: 1 slot left",
// "At limit: no free slot") with an icon and a word in the tone's colour and line style (solid ok, dashed
// near, dotted at), so the state is never colour alone. Styled by @gemsforge/tokens .gf-meter-card.
import { useId, type ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import { DashIcon, type DashIconName, type DashStatus } from '../../internal/dashboard.js';

/** ok: room left. near: almost full. at: full. */
export type MeterState = 'ok' | 'near' | 'at';

export interface MeterCardProps {
  /** What is being measured, for example "Agent seats". */
  name: ReactNode;
  /** How many are used. */
  used: number;
  /** How many there are in all. */
  total: number;
  /** ok, near (watch tone) or at (broken tone). Anything else reads as near, never as ok. */
  state: MeterState;
  /** A short muted line under the state, for example what to do next. */
  note?: ReactNode;
  /** The thing being counted, singular. Plural adds "s". Default "slot". */
  unit?: string;
  /** Heading level of the name. Default 3. */
  headingLevel?: 2 | 3 | 4;
  /** compact: the dense notebook size. Same as .gf-compact on a container. Default default. */
  density?: 'default' | 'compact';
  className?: string;
}

const TONE: Record<MeterState, DashStatus> = { ok: 'ok', near: 'watch', at: 'broken' };
const ICON: Record<MeterState, DashIconName> = { ok: 'check', near: 'alert', at: 'x' };

/** The state's words: "N slots free", "Near limit: N slots left" or "At limit: no free slot". */
export function meterWords(state: MeterState, used: number, total: number, unit = 'slot'): string {
  const free = Math.max(0, Math.round(total) - Math.round(used));
  const units = (n: number) => `${n} ${n === 1 ? unit : `${unit}s`}`;
  if (state === 'at') return `At limit: no free ${unit}`;
  if (state === 'ok') return `${units(free)} free`;
  return `Near limit: ${units(free)} left`;
}

const safeNumber = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0);

/** A card showing how much of a limit is used. */
export function MeterCard({ name, used, total, state, note, unit = 'slot', headingLevel = 3, density = 'default', className }: MeterCardProps) {
  const uid = useId();
  const s: MeterState = state === 'ok' || state === 'at' ? state : 'near';
  const u = safeNumber(used);
  const t = safeNumber(total);
  const pct = t ? Math.min(100, Math.round((u / t) * 100)) : 0;
  const Heading = `h${[2, 3, 4].includes(headingLevel) ? headingLevel : 3}` as 'h3';
  return (
    <article className={cx('gf-meter-card', `gf-st-${TONE[s]}`, density === 'compact' && 'gf-compact', className)} aria-labelledby={`${uid}-n`}>
      <Heading id={`${uid}-n`} className="gf-meter-card__name">
        {name}
      </Heading>
      <p className="gf-meter-card__count">
        <strong className="gf-meter-card__used">{u}</strong> of {t} used
      </p>
      <span className="gf-meter-card__bar" aria-hidden="true">
        <i style={{ width: `${pct}%` }} />
      </span>
      <p className="gf-meter-card__state">
        <DashIcon name={ICON[s]} />
        {meterWords(s, u, t, unit)}
      </p>
      {note && <p className="gf-meter-card__note">{note}</p>}
    </article>
  );
}
