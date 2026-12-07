// FormActions (GemsForge/ui#9). Contract: contracts/FormActions.contract.json. The button row that ends a
// form, main action last. Styled by @gemsforge/tokens .gf-form-actions.
import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../internal/cx.js';

export interface FormActionsProps extends HTMLAttributes<HTMLDivElement> {
  /** end: buttons on the right (cards, dialogs); start: on the left (long pages). */
  align?: 'end' | 'start';
  children: ReactNode;
}

/** The buttons at the end of a form. */
export function FormActions({ align = 'end', className, children, ...rest }: FormActionsProps) {
  return (
    <div {...rest} className={cx('gf-form-actions', align === 'start' && 'gf-form-actions--start', className)}>
      {children}
    </div>
  );
}
