// TextField (GemsForge/ui#7). Contract: contracts/TextField.contract.json. Seeded from the tax client
// admin TextField and Field (label tied to the control, hint tied with aria-describedby, onChange(value));
// styled by @gemsforge/tokens .gf-field, .gf-label, .gf-input, .gf-hint, .gf-error.
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type Ref, type TextareaHTMLAttributes } from 'react';
import { cx } from '../../internal/cx.js';

export type TextFieldKind = 'text' | 'number' | 'email' | 'phone' | 'url';

const KINDS: Record<TextFieldKind, Pick<InputHTMLAttributes<HTMLInputElement>, 'type' | 'inputMode' | 'autoComplete'>> = {
  text: { type: 'text' },
  number: { type: 'text', inputMode: 'decimal' },
  email: { type: 'email', inputMode: 'email', autoComplete: 'email' },
  phone: { type: 'tel', inputMode: 'tel', autoComplete: 'tel' },
  url: { type: 'url', inputMode: 'url', autoComplete: 'url' },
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
  /** Sets the input type, keyboard and autocomplete. Phone renders type="tel". */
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
  const autoId = useId();
  const id = fixedId ?? autoId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  const shared = {
    ...rest,
    id,
    className: cx('gf-input', width !== 'long' && `gf-input--${width}`),
    value,
    defaultValue,
    placeholder,
    required: required || undefined,
    disabled: disabled || undefined,
    readOnly: readOnly || undefined,
    'aria-invalid': error ? ('true' as const) : undefined,
    'aria-describedby': describedBy,
    onChange: onChange ? (event: { target: { value: string } }) => onChange(event.target.value) : undefined,
  };
  return (
    <div className={cx('gf-field', className)}>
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
      {multiline ? <textarea {...shared} ref={ref as Ref<HTMLTextAreaElement>} /> : <input {...(KINDS[kind] ?? KINDS.text)} {...shared} ref={ref as Ref<HTMLInputElement>} />}
      {error && (
        <p className="gf-error" id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  );
});
