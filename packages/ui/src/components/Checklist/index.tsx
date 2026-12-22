// Checklist (GemsForge/ui#158). Contract: contracts/Checklist.contract.json. Numbered rows, each a title with
// its status word kept on the right (a minmax(0,1fr) auto grid, so the badge stays beside a wrapping title).
// Built on a native details/summary: open while any row is open, with the summary hidden; folded to one line
// ("10 of 10 setup steps done · Show the steps") once every row is done; open again when a row is unticked.
// Folding hides the control that ticked the last row, so focus moves from it to the summary (GemsForge/ui#171).
// Pattern first hand-built in GemsForge/platform#294. Styled by @gemsforge/tokens .gf-checklist.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import { DashIcon } from '../../internal/dashboard.js';

export interface ChecklistItem {
  /** The row's title. Any node, so a link or a button to the step fits. */
  title: ReactNode;
  /** Whether this row is done. */
  done?: boolean;
  /** The status word. Default "Done" or "To do". */
  status?: string;
}

export interface ChecklistProps {
  /** The rows in order. */
  items: ChecklistItem[];
  /** Accessible name of the list, for example "Setup steps". */
  label?: string;
  /** What the rows are, plural, for the folded line: "N of N <noun> done". Default "steps". */
  noun?: string;
  /** The words that open the folded list. Default "Show the steps". */
  showLabel?: string;
  /** The words that fold it again. Default "Hide the steps". */
  hideLabel?: string;
  /** Words for the two states. */
  doneWord?: string;
  todoWord?: string;
  /** Start open even when every row is done. Default false. */
  defaultOpen?: boolean;
  /** compact: the dense notebook size. Same as .gf-compact on a container. Default default. */
  density?: 'default' | 'compact';
  className?: string;
}

/** The folded line's words: "3 of 3 steps done". */
export function checklistSummary(items: ChecklistItem[], noun = 'steps'): string {
  const done = items.filter((i) => i.done).length;
  return `${done} of ${items.length} ${noun} done`;
}

/** A numbered checklist that folds to one line once every row is done. */
export function Checklist({ items, label, noun = 'steps', showLabel = 'Show the steps', hideLabel = 'Hide the steps', doneWord = 'Done', todoWord = 'To do', defaultOpen = false, density = 'default', className }: ChecklistProps) {
  const list = Array.isArray(items) ? items : [];
  const allDone = list.length > 0 && list.every((i) => i.done);
  const [open, setOpen] = useState(defaultOpen || !allDone);
  // Fold or unfold only when "every row done" changes, not on mount (StrictMode runs effects twice).
  const was = useRef(allDone);
  const root = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);
  useEffect(() => {
    if (was.current === allDone) return;
    was.current = allDone;
    // The list is still open here. Hiding it would drop focus to the page body, so hand focus over first; focus
    // anywhere else on the page stays where it is.
    if (allDone && root.current?.contains(root.current.ownerDocument.activeElement)) summary.current?.focus();
    setOpen(!allDone);
  }, [allDone]);
  return (
    <details
      ref={root}
      className={cx('gf-checklist', allDone && 'gf-checklist--all-done', density === 'compact' && 'gf-compact', className)}
      data-all={allDone ? 'yes' : 'no'}
      open={open || !allDone}
      onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}
    >
      <summary ref={summary} className="gf-checklist__summary">
        <span className="gf-checklist__count">
          <DashIcon name="check" />
          {checklistSummary(list, noun)}
        </span>
        <span className="gf-checklist__show">{open ? hideLabel : showLabel}</span>
      </summary>
      <ol className="gf-checklist__list" aria-label={label}>
        {list.map((item, i) => (
          <li key={i} className={cx('gf-checklist__row', item.done && 'is-done')}>
            <span className="gf-checklist__num" aria-hidden="true">
              {i + 1}
            </span>
            <span className="gf-checklist__title">{item.title}</span>
            <span className={cx('gf-status-pill', 'gf-checklist__badge', item.done ? 'gf-st-ok' : 'gf-st-neutral')}>
              {item.done && <DashIcon name="check" />}
              {item.status || (item.done ? doneWord : todoWord)}
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}
