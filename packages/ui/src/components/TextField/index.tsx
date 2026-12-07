// TextField (GemsForge/ui#7). Contract: contracts/TextField.contract.json. Seeded from the tax client
// admin TextField and Field (label tied to the control, hint tied with aria-describedby, onChange(value));
// styled by @gemsforge/tokens .gf-field, .gf-label, .gf-input, .gf-hint, .gf-error. The label, hint and error
// wiring is Field's (GemsForge/ui#9).
import { forwardRef, type InputHTMLAttributes, type ReactNode, type Ref, type TextareaHTMLAttributes } from 'react';
import { cx } from '../../internal/cx.js';
import { Field } from '../Field/index.js';

export type TextFieldKind = 'text' | 'number' | 'email' | 'phone' | 'url' | 'password' | 'search';

const KINDS: Record<TextFieldKind, Pick<InputHTMLAttributes<HTMLInputElement>, 'type' | 'inputMode' | 'autoComplete'>> = {
  text: { type: 'text' },
  number: { type: 'text', inputMode: 'decimal' },
  email: { type: 'email', inputMode: 'email', autoComplete: 'email' },
  phone: { type: 'tel', inputMode: 'tel', autoComplete: 'tel' },
  url: { type: 'url', inputMode: 'url', autoComplete: 'url' },
  // Pass autoComplete="current-password" or "new-password"; the browser's password manager needs to know which.
  password: { type: 'password' },
  search: { type: 'search', inputMode: 'search' },
};

type NativeProps = Omit<InputHTMLAttributes<HTMLInputElement> & TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value' | 'defaultValue' | 'type' | 'children' | 'width'>;

export interface TextFieldProps extends NativeProps {
  /** Visible label. Required even when hidden. */
  label: ReactNode;
  /** false hides the label visually only; it stays the accessible name. */
  showLabel?: boolean;
  value?: string;
  defaultValue?: string;
  /** Called with the new text on every change. */
  onChange?: (value: string) => void;
  /** Sets the input type, keyboard and autocomplete. Phone renders type="tel"; password needs your autoComplete. */
  kind?: TextFieldKind;
  /** Renders a textarea that grows vertically. */
  multiline?: boolean;
  /** Width that hints at the expected length. */
  width?: 'xs' | 'short' | 'medium' | 'long';
  /** Help text under the label, tied with aria-describedby. */
  hint?: ReactNode;
  /** Error text: sets aria-invalid and is announced. */
  error?: ReactNode;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  placeholder?: string;
}

/** A labelled text input or textarea, with optional hint and error text. */
export const TextField = forwardRef<HTMLInputElement | HTMLTextAreaElement, TextFieldProps>(function TextField(
  {
    label,
    showLabel = true,
    value,
    defaultValue,
    onChange,
    kind = 'text',
    multiline = false,
    width = 'long',
    hint,
    error,
    required = false,
    disabled = false,
    readOnly = false,
    placeholder,
    id: fixedId,
    className,
    ...rest
  },
  ref,
) {
  const shared = {
    ...rest,
    className: cx('gf-input', width !== 'long' && `gf-input--${width}`),
    value,
    defaultValue,
    placeholder,
    required: required || undefined,
    disabled: disabled || undefined,
    readOnly: readOnly || undefined,
    onChange: onChange ? (event: { target: { value: string } }) => onChange(event.target.value) : undefined,
  };
  return (
    <Field label={label} showLabel={showLabel} hint={hint} error={error} required={required} id={fixedId} className={className}>
      {(control) =>
        multiline ? (
          <textarea {...shared} {...control} ref={ref as Ref<HTMLTextAreaElement>} />
        ) : (
          <input {...(KINDS[kind] ?? KINDS.text)} {...shared} {...control} ref={ref as Ref<HTMLInputElement>} />
        )
      }
    </Field>
  );
});
