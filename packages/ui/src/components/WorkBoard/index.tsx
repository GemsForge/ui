// WorkBoard (GemsForge/ui#301). Contract: contracts/WorkBoard.contract.json. The board view of a grouped StatusTable:
// it takes the same columns and groups, and shows each group as a column of cards. Styled by @gemsforge/tokens
// .gf-work-board.
import { useId, type ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import { statusTone } from '../../internal/dashboard.js';
import { cellBody, isCellObject, type StatusTableColumn, type StatusTableGroup } from '../StatusTable/index.js';

export interface WorkBoardProps {
  /** Accessible name, for example "Work by status". */
  label: string;
  /** The StatusTable's columns: each card shows its cells in this order. */
  columns: readonly StatusTableColumn[];
  /** The StatusTable's groups: one board column each, empty ones included. */
  groups: readonly StatusTableGroup[];
  /** Heading level of the column names. Default 3. */
  headingLevel?: 2 | 3 | 4;
  /** Shown in a column with no cards. Default "Nothing here." */
  empty?: ReactNode;
  className?: string;
}

/** A column of cards for each group. */
export function WorkBoard({ label, columns, groups, headingLevel = 3, empty = 'Nothing here.', className }: WorkBoardProps) {
  const uid = useId();
  const Heading = `h${[2, 3, 4].includes(headingLevel) ? headingLevel : 3}` as 'h3';
  return (
    <div className={cx('gf-work-board', className)} role="region" aria-label={label} tabIndex={0}>
      {groups.map((g, i) => (
        <section key={i} className={`gf-work-board__column gf-st-${statusTone(g.tone)}`} aria-labelledby={`${uid}-${i}`}>
          <Heading id={`${uid}-${i}`} className="gf-work-board__name">
            {g.name} <span className="gf-work-board__count">{g.rows.length}</span>
          </Heading>
          {g.rows.length ? (
            <ul className="gf-work-board__cards" role="list">
              {g.rows.map((r, j) => (
                <li key={j} className={cx('gf-work-board__card', `gf-st-${r.done ? 'neutral' : statusTone(r.tone)}`, r.done && 'gf-work-board__card--done')}>
                  <div className="gf-work-board__title">{r.header}</div>
                  <dl className="gf-work-board__facts">
                    {columns.map((col, k) => {
                      const c = r.cells[k];
                      if (c === undefined || c === null || c === '') return null;
                      const plain = typeof (isCellObject(c) ? c.value : c) !== 'object' && !(isCellObject(c) && c.pill) && col.cardLabel !== false;
                      return (
                        <div key={k}>
                          <dt className={plain ? undefined : 'gf-visually-hidden'}>{col.label}</dt>
                          <dd>{cellBody(c, true)}</dd>
                        </div>
                      );
                    })}
                  </dl>
                </li>
              ))}
            </ul>
          ) : (
            <p className="gf-work-board__empty">{empty}</p>
          )}
        </section>
      ))}
    </div>
  );
}
