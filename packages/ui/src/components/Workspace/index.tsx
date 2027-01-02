'use client';
// Workspace (GemsForge/ui#292). Contract: contracts/Workspace.contract.json. One framed panel with a dark section
// menu beside the chosen section, after the tax client admin's Workspace and the portfolio Studio's WorkspaceOutline.
// Styled by @gemsforge/tokens .gf-workspace.
import { useId, useRef, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../internal/cx.js';

export interface WorkspaceSection<T extends string = string> {
  /** Unique within the workspace; onChange reports it. */
  value: T;
  label: string;
  /** Decorative icon before the label, drawn in currentColor. */
  icon?: ReactNode;
  /** A short status after the label, such as "1 to fix". */
  badge?: string;
}

export interface WorkspaceProps<T extends string = string> extends Omit<HTMLAttributes<HTMLDivElement>, 'aria-label' | 'onChange' | 'title'> {
  /** Accessible name of the section menu, for example "Booking sections". */
  label: string;
  /** The sections in order. */
  sections: readonly WorkspaceSection<T>[];
  /** The section being shown. The app holds it. */
  value: T;
  /** Called with a section's value when it is pressed. */
  onChange: (value: T) => void;
  /** The chosen section: an EditSurface, or a form. */
  children: ReactNode;
}

/** Sections on one side, the chosen one on the other; the menu moves on top when the frame is narrow. */
export function Workspace<T extends string>({ label, sections, value, onChange, children, className, ...rest }: WorkspaceProps<T>) {
  const pane = useId();
  const frame = useRef<HTMLDivElement>(null);
  const choose = (next: T) => {
    onChange(next);
    // Start the next section at its top when the last one was scrolled.
    if ((frame.current?.getBoundingClientRect().top ?? 0) < 0) frame.current?.scrollIntoView({ block: 'start' });
  };
  return (
    <div {...rest} ref={frame} className={cx('gf-workspace', className)}>
      <div className="gf-workspace__grid">
        <nav className="gf-workspace__menu" aria-label={label}>
          <ul>
            {sections.map((s) => (
              <li key={s.value}>
                <button type="button" aria-current={s.value === value ? 'true' : undefined} aria-controls={pane} onClick={() => choose(s.value)}>
                  {s.icon && <span className="gf-workspace__icon" aria-hidden="true">{s.icon}</span>}
                  <span>{s.label}</span>
                  {s.badge && <span className="gf-workspace__badge">{s.badge}</span>}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div id={pane} className="gf-workspace__pane">{children}</div>
      </div>
    </div>
  );
}
