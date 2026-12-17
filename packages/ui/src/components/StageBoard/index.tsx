// StageBoard (GemsForge/ui#131). Contract: contracts/StageBoard.contract.json. One row per project with the
// number of stories at each stage, and an optional "your step" cell. The owner picked it on 16 Dec 2026
// ("the numbers stories at their stages with the different light indication"). A cell's tone shows as fill,
// border style and a word, so it never relies on colour alone. Styled by @gemsforge/tokens .gf-board.
import type { ReactNode } from 'react';
import { cx } from '../../internal/cx.js';

/** plain = nothing to do, watch = waiting on the owner (dashed), broken = stuck (dotted). */
export type StageTone = 'plain' | 'watch' | 'broken';

export interface StageCell {
  /** The stage name, for example "In review". */
  stage: string;
  count: number | null;
  tone?: StageTone;
}

export interface StageRow {
  name: string;
  /** A short line under the name, for example the repository. */
  sub?: string;
  /** Opens the project. */
  href?: string;
  /** Shown before the name, for example a logo. */
  mark?: ReactNode;
  stages: readonly StageCell[];
  /** The owner's next step on this project, if any. */
  step?: { text: string; tone?: StageTone; href?: string };
}

export interface StageBoardProps {
  rows: readonly StageRow[];
  /** Accessible name, for example "Projects by stage". */
  label: string;
  /** Words read for each tone. Default: watch "waiting on you", broken "stuck". */
  toneWords?: Partial<Record<Exclude<StageTone, 'plain'>, string>>;
  /** Title of the step column. Default "Your step". Leave rows without step to hide it. */
  stepTitle?: string;
  /** Shown when there are no rows. Default "No active projects." */
  empty?: string;
  className?: string;
}

const TONES: readonly StageTone[] = ['plain', 'watch', 'broken'];
const toneOf = (t: unknown): StageTone => (TONES.includes(t as StageTone) ? (t as StageTone) : 'plain');

/** Projects by stage: counts with fine, waiting-on-you and stuck tones. */
export function StageBoard({ rows, label, toneWords, stepTitle = 'Your step', empty = 'No active projects.', className }: StageBoardProps) {
  const words = { watch: 'waiting on you', broken: 'stuck', ...toneWords };
  const hasStep = rows.some((r) => r.step);
  const word = (tone: StageTone) => (tone === 'plain' ? null : <span className="gf-visually-hidden">, {words[tone]}</span>);
  if (!rows.length) return <p className={cx('gf-board__empty', className)}>{empty}</p>;
  return (
    <ul className={cx('gf-board', className)} aria-label={label}>
      {rows.map((row, i) => (
        <li key={i} className="gf-board__row">
          <div className="gf-board__name">
            {row.mark}
            <span>
              <b>{row.href ? <a href={row.href}>{row.name}</a> : row.name}</b>
              {row.sub && <small>{row.sub}</small>}
            </span>
          </div>
          <ul className="gf-board__cells" aria-label={`${row.name} stages`}>
            {row.stages.map((cell) => {
              const tone = toneOf(cell.tone);
              return (
                <li key={cell.stage} className={`gf-board__cell gf-board--${tone}`}>
                  <b>{cell.count ?? '–'}</b>
                  <span>
                    {cell.stage}
                    {word(tone)}
                  </span>
                </li>
              );
            })}
            {hasStep && (
              <li className={`gf-board__cell gf-board__step gf-board--${toneOf(row.step?.tone ?? (row.step ? 'watch' : 'plain'))}`}>
                <b aria-hidden="true">{row.step ? '!' : '–'}</b>
                <span>
                  <span className="gf-visually-hidden">{stepTitle}: </span>
                  {row.step ? row.step.href ? <a href={row.step.href}>{row.step.text}</a> : row.step.text : 'None'}
                  {row.step && word(toneOf(row.step.tone ?? 'watch'))}
                </span>
              </li>
            )}
          </ul>
        </li>
      ))}
    </ul>
  );
}
