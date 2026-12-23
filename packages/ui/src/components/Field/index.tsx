'use client';
// Field (GemsForge/ui#9). Contract: contracts/Field.contract.json. Gives any one control a label, hint,
// required marker and error text, tied with for/id, aria-describedby and aria-invalid. (TextField uses
// React Aria's own field parts instead.) Styled by @gemsforge/tokens .gf-field, .gf-label, .gf-hint, .gf-error.
import { cloneElement, isValidElement, useId, type HTMLAttributes, type ReactElement, type ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import { useAnnounceErrors } from '../../internal/form-context.js';

/** What Field gives its control. */
export interface FieldControlProps {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: 'true';
}

export interface FieldProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'id'> {
  /** Visible label. Required even when hidden. */
  label: ReactNode;
  /** false hides the label visually only; it stays the accessible name. */
  showLabel?: boolean;
  /** Help text under the label, tied with aria-describedby. */
  hint?: ReactNode;
  /** Error text: sets aria-invalid on the control. */
  error?: ReactNode;
  /** Shows the required marker. */
  required?: boolean;
  /** The control's id; generated when not set. */
  id?: string | undefined;
  /** The control: an element gets the props cloned in; a function gets them to spread. */
  children: ReactElement<Partial<FieldControlProps>> | ((control: FieldControlProps) => ReactNode);
}

const join = (...ids: (string | undefined)[]) => ids.filter(Boolean).join(' ') || undefined;

/** A label, hint and error around one control. */
export function Field({ label, showLabel = true, hint, error, required = false, id: fixedId, className, children, ...rest }: FieldProps) {
  const autoId = useId();
  const id = fixedId ?? autoId;
  const announce = useAnnounceErrors();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const control: FieldControlProps = { id, 'aria-describedby': join(hintId, errorId), 'aria-invalid': error ? 'true' : undefined };
  let content: ReactNode;
  if (typeof children === 'function') content = children(control);
  else if (isValidElement(children)) content = cloneElement(children, { ...control, 'aria-describedby': join(children.props['aria-describedby'], control['aria-describedby']) });
  else content = children;
  return (
    <div {...rest} className={cx('gf-field', className)}>
      <label className={cx('gf-label', !showLabel && 'gf-visually-hidden')} htmlFor={id}>
        {label}
        {required && (
          <span className="gf-required" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {hint && (
        <p className="gf-hint" id={hintId}>
          {hint}
        </p>
      )}
      {content}
      {error && (
        <p className="gf-error" id={errorId} role={announce ? 'alert' : undefined}>
          {error}
        </p>
      )}
    </div>
  );
}
