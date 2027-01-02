// EditSurface (GemsForge/ui#292). Contract: contracts/EditSurface.contract.json. A header over the real thing being
// edited: what it is, how to change it, whether it is saved, and the actions. Its words are EditableText.
// Styled by @gemsforge/tokens .gf-edit-surface.
import { useId, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../internal/cx.js';

export interface EditSurfaceProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** What is being edited, for example "Booking page". */
  title: ReactNode;
  /** One line on how to change it. Default "Click any words to change them". */
  hint?: ReactNode;
  /** Whether it is saved, for example "Unsaved changes". Read out when it changes. */
  status?: ReactNode;
  /** Buttons such as Save or Publish. */
  actions?: ReactNode;
  /** Heading level of the title. Default 2. */
  headingLevel?: 2 | 3 | 4;
  /** The thing as people will see it. */
  children: ReactNode;
}

/** The real thing, ready to edit in place, under a header with its name, status and actions. */
export function EditSurface({ title, hint = 'Click any words to change them', status, actions, headingLevel = 2, children, className, ...rest }: EditSurfaceProps) {
  const id = useId();
  const Heading = `h${headingLevel}` as 'h2';
  return (
    <section {...rest} className={cx('gf-edit-surface', className)} aria-labelledby={id}>
      <div className="gf-edit-surface__bar">
        <div>
          <Heading id={id} className="gf-edit-surface__title">{title}</Heading>
          {hint && <p className="gf-edit-surface__hint">{hint}</p>}
        </div>
        <div className="gf-edit-surface__actions">
          <span className="gf-edit-surface__status" role="status">{status}</span>
          {actions}
        </div>
      </div>
      <div className="gf-edit-surface__stage">{children}</div>
    </section>
  );
}
