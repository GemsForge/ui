'use client';
// FieldGroup (GemsForge/ui#9). Contract: contracts/FieldGroup.contract.json. A fieldset whose legend names
// a set of related controls. Styled by @gemsforge/tokens .gf-fieldset, .gf-legend, .gf-hint, .gf-error.
import { useId, type FieldsetHTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../internal/cx.js';
import { useAnnounceErrors } from '../../internal/form-context.js';

export interface FieldGroupProps extends FieldsetHTMLAttributes<HTMLFieldSetElement> {
  /** Names the group. */
  legend: ReactNode;
  /** Help text under the legend. */
  hint?: ReactNode;
  /** An error about the whole group. */
  error?: ReactNode;
  /** Shows the required marker on the legend. */
  required?: boolean;
  children: ReactNode;
}

/** Related controls under one legend. */
export function FieldGroup({ legend, hint, error, required = false, className, children, ...rest }: FieldGroupProps) {
  const id = useId();
  const announce = useAnnounceErrors();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <fieldset {...rest} className={cx('gf-fieldset', className)} aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}>
      <legend className="gf-legend">
        {legend}
        {required && (
          <span className="gf-required" aria-hidden="true">
            *
          </span>
        )}
      </legend>
      {hint && (
        <p className="gf-hint" id={hintId}>
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p className="gf-error" id={errorId} role={announce ? 'alert' : undefined}>
          {error}
        </p>
      )}
    </fieldset>
  );
}
