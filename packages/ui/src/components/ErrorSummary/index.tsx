'use client';
// ErrorSummary (GemsForge/ui#9). Contract: contracts/ErrorSummary.contract.json. Lists a submitted form's
// problems with a link to each field; Form focuses it on a failed submit. Follows the GOV.UK pattern: the
// container takes focus, its content is a role=alert region. Styled by @gemsforge/tokens .gf-error-summary.
import { forwardRef, useId, type HTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { cx } from '../../internal/cx.js';

export interface ErrorSummaryItem {
  /** The field control's id; the link moves focus there. */
  id: string;
  message: ReactNode;
}

export interface ErrorSummaryProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  errors: ErrorSummaryItem[];
  /** A problem not tied to one field, such as a server error. */
  formError?: ReactNode;
  title?: ReactNode;
  titleLevel?: 2 | 3 | 4;
}

function goTo(event: MouseEvent<HTMLAnchorElement>, id: string) {
  const target = event.currentTarget.ownerDocument.getElementById(id);
  if (!target) return; // let the browser follow the fragment
  event.preventDefault();
  target.scrollIntoView?.({ block: 'center' });
  target.focus();
}

/** The list of problems at the top of a form. Renders nothing when there are none. */
export const ErrorSummary = forwardRef<HTMLDivElement, ErrorSummaryProps>(function ErrorSummary(
  { errors, formError, title = 'There is a problem', titleLevel = 2, className, ...rest },
  ref,
) {
  const titleId = useId();
  if (!errors.length && !formError) return null;
  const Heading = `h${titleLevel}` as 'h2';
  return (
    <div {...rest} ref={ref} tabIndex={-1} aria-labelledby={titleId} className={cx('gf-alert', 'gf-alert--danger', 'gf-error-summary', className)}>
      <div role="alert">
        <Heading id={titleId} className="gf-error-summary__title">
          {title}
        </Heading>
        {formError && <p className="gf-error-summary__message">{formError}</p>}
        {errors.length > 0 && (
          <ul className="gf-error-summary__list">
            {errors.map((e) => (
              <li key={e.id}>
                <a href={`#${e.id}`} onClick={(event) => goTo(event, e.id)}>
                  {e.message}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
});
