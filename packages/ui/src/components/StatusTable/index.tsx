'use client';
// StatusTable (GemsForge/ui#149). Contract: contracts/StatusTable.contract.json. A table for comparing
// rows, in the dashboard kit's status look: each row's tone tints it lightly and draws a 4px left border in
// the tone's line style (solid ok, dashed watch, dotted broken, plain neutral), and its word is in the row
// header, so status is never colour alone. Optional group rows (a dark band with a count), number cells with
// their own tone, pills and Term definitions in cells, a one-line key, and a sideways scroll inside its own
// box on narrow screens. Styled by @gemsforge/tokens .gf-status-table.
import { Fragment, isValidElement, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import { DEFAULT_STATUS_LABELS, StatusPill, dashStatus, statusTone, type DashStatus, type StatusTone } from '../../internal/dashboard.js';
import { Term } from '../Term/index.js';
import { DEFAULT_TONE_WORDS } from './helpers.js';

// DEFAULT_TONE_WORDS lives in ./helpers.ts, a server-safe module (GemsForge/ui#129).
export { DEFAULT_TONE_WORDS };

export interface StatusTableColumn {
  /** Column heading. */
  label: ReactNode;
  /** Right-aligned number column (.gf-status-table__num). */
  num?: boolean;
  /** A definition for the heading, shown as a Term. */
  definition?: ReactNode;
  /** In a WorkBoard card, false hides the label beside a plain value that speaks for itself. Screen readers still read it. */
  cardLabel?: boolean;
}

/** A cell's content, with options. A plain value (text, number or element) is also a cell. */
export interface StatusTableCellObject {
  value: ReactNode;
  /** Colours this cell (number cells): fill, colour and a hidden word. */
  tone?: StatusTone;
  /** Shows the value as a StatusPill in this status; the value (text or a number) is the pill's word. neutral is a plain pill with no icon. */
  pill?: StatusTone;
  /** Shows the value as a Term with this definition. */
  definition?: ReactNode;
  example?: ReactNode;
}
export type StatusTableCell = ReactNode | StatusTableCellObject;

export interface StatusTableRow {
  /** Row header (bold, th scope="row"). */
  header: ReactNode;
  /** A definition for the row header, shown as a Term. */
  definition?: ReactNode;
  /** Tints the row and sets its left border. No tone is neutral. */
  tone?: StatusTone;
  /** The row's tone word; defaults to toneWords. */
  word?: string;
  /** Finished: the row turns gray and its name is struck through. Say so in a cell or the row's word too. */
  done?: boolean;
  /** One cell per column after the header column. */
  cells: readonly StatusTableCell[];
}

export interface StatusTableGroup {
  name: ReactNode;
  /** With emphasis strong, the name shows as a solid status label. Rows then don't repeat it in a cell. */
  tone?: StatusTone;
  rows: readonly StatusTableRow[];
}

export interface StatusTableProps {
  /** The table's caption and accessible name. */
  caption: ReactNode;
  /** Hide the caption visually (it stays the table's name). Default false. */
  captionHidden?: boolean;
  /** Heading of the row-header column. */
  rowHeader: ReactNode;
  /** The other columns, in order. */
  columns: readonly StatusTableColumn[];
  /** Ungrouped rows. */
  rows?: readonly StatusTableRow[];
  /** Groups, each with a dark header row and a count. Used instead of rows. */
  groups?: readonly StatusTableGroup[];
  /** Word for each tone, shown in the row header. */
  toneWords?: Partial<Record<StatusTone, string>>;
  /** visible: the tone word shows under the row header. hidden: read only (when a pill cell already shows it). Default visible. */
  rowWords?: 'visible' | 'hidden';
  /** Shows a one-line key above the table for the tones in use. Default false. */
  showKey?: boolean;
  /** Word after a group's count, for screen readers. Default "rows". */
  countWord?: string;
  /** Hint on narrow screens. Default "Swipe sideways to see all". */
  hint?: string;
  /** Shown instead of the table when there are no rows. Default "Nothing to compare yet." */
  empty?: ReactNode;
  /** strong: the whole row takes its status color and pills are solid words with no icon, the default look for app screens. Default soft. */
  emphasis?: 'soft' | 'strong';
  /** compact: the dense notebook size (14px text, one-line chips, 24px targets). Same as .gf-compact on a container. Default default. */
  density?: 'default' | 'compact';
  className?: string;
}

export const isCellObject = (c: StatusTableCell): c is StatusTableCellObject =>
  typeof c === 'object' && c !== null && !isValidElement(c) && !Array.isArray(c) && 'value' in (c as object);

/** A cell's contents: its pill, its term or its plain value. wordOnly leaves the icon out of a pill. Also used by WorkBoard. */
export function cellBody(c: StatusTableCell, wordOnly = false): ReactNode {
  if (!isCellObject(c)) return c;
  const { value, pill } = c;
  if (pill === 'neutral') return <span className="gf-status-pill">{value}</span>;
  if (pill) {
    const status = dashStatus(pill);
    const label = typeof value === 'string' || typeof value === 'number' ? String(value) : DEFAULT_STATUS_LABELS[status].label;
    return wordOnly ? <span className={`gf-status-pill gf-st-${status}`}>{label}</span> : <StatusPill status={status} label={label} />;
  }
  if (c.definition) return <Term definition={c.definition} example={c.example}>{value}</Term>;
  return value;
}

/** Rows to compare, each tinted and bordered by its tone. */
export function StatusTable({
  caption, captionHidden = false, rowHeader, columns, rows = [], groups, toneWords, rowWords = 'visible', showKey = false,
  countWord = 'rows', hint = 'Swipe sideways to see all', empty = 'Nothing to compare yet.', emphasis = 'soft', density = 'default', className,
}: StatusTableProps) {
  const uid = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    setReady(true);
    const measure = () => setOverflow(!!wrap.current && wrap.current.scrollWidth > wrap.current.clientWidth + 1);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  const words = { ...DEFAULT_TONE_WORDS, ...toneWords };
  const sets: { name?: ReactNode; tone?: StatusTone; rows: readonly StatusTableRow[] }[] = groups ? groups.filter((g) => g.rows.length) : [{ rows }];
  const all = sets.flatMap((s) => s.rows);
  if (!all.length) return <p className={cx('gf-status-table__empty', density === 'compact' && 'gf-compact', className)}>{empty}</p>;
  const used = (['ok', 'watch', 'broken', 'neutral'] as const).filter((t) => all.some((r) => statusTone(r.tone) === t));
  const span = columns.length + 1;

  const cell = (c: StatusTableCell, col: StatusTableColumn | undefined, i: number) => {
    const obj = isCellObject(c) ? c : null;
    const tone = obj?.tone !== undefined ? statusTone(obj.tone) : null;
    return (
      <td key={i} className={cx(col?.num && 'gf-status-table__num', tone && `gf-st-${tone}`)}>
        {cellBody(c, emphasis === 'strong')}
        {tone && <span className="gf-visually-hidden">, {words[tone]}</span>}
      </td>
    );
  };

  const row = (r: StatusTableRow, i: number, group?: string) => {
    const tone = r.done ? 'neutral' : statusTone(r.tone);
    return (
      <tr key={i} className={cx('gf-status-table__row', `gf-st-${tone}`, r.done && 'gf-status-table__row--done')}>
        <th scope="row">
          {r.definition ? <Term definition={r.definition}>{r.header}</Term> : r.header}
          <span className="gf-visually-hidden">, </span>
          <span className={rowWords === 'hidden' ? 'gf-visually-hidden' : 'gf-status-table__word'}>{r.word ?? group ?? words[tone]}</span>
        </th>
        {columns.map((col, j) => cell(r.cells[j] ?? '', col, j))}
      </tr>
    );
  };

  return (
    <div className={cx('gf-status-table-set', emphasis === 'strong' && 'gf-status-table-set--strong', density === 'compact' && 'gf-compact', className)} data-ready={ready ? '' : undefined} data-overflow={overflow ? '' : undefined}>
      {showKey && (
        <ul className="gf-status-table__key" aria-label="Row key">
          {used.map((t) => (
            <li key={t} className={`gf-st-${t}`}>
              {words[t]}
            </li>
          ))}
        </ul>
      )}
      <p className="gf-status-table__hint">{hint}</p>
      <div ref={wrap} className="gf-status-table-wrap" role="region" tabIndex={0} aria-labelledby={`${uid}-cap`}>
        <table className="gf-status-table">
          <caption id={`${uid}-cap`} className={captionHidden ? 'gf-visually-hidden' : undefined}>
            {caption}
          </caption>
          <thead>
            <tr>
              <th scope="col">{rowHeader}</th>
              {columns.map((col, j) => (
                <th key={j} scope="col" className={col.num ? 'gf-status-table__num' : undefined}>
                  {col.definition ? <Term definition={col.definition}>{col.label}</Term> : col.label}
                </th>
              ))}
            </tr>
          </thead>
          {sets.map((set, g) => (
            <tbody key={g}>
              {set.name !== undefined && (
                <tr className={cx('gf-status-table__group', set.tone && `gf-st-${statusTone(set.tone)}`)}>
                  <th scope="rowgroup" colSpan={span}>
                    {emphasis === 'strong' && set.tone ? cellBody({ value: set.name, pill: set.tone }, true) : set.name}{' '}
                    <span className="gf-status-table__count">
                      {set.rows.length}
                      <span className="gf-visually-hidden"> {countWord}</span>
                    </span>
                  </th>
                </tr>
              )}
              {set.rows.map((r, i) => (
                <Fragment key={i}>{row(r, i, emphasis === 'strong' && set.tone && typeof set.name === 'string' ? set.name : undefined)}</Fragment>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </div>
  );
}
