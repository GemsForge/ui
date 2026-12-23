'use client';
// TextField (GemsForge/ui#7). Contract: contracts/TextField.contract.json. Built on React Aria Components:
// RAC TextField ties the Label, the Input or TextArea, the hint (Text slot="description") and the error
// (FieldError) together with ids, aria-describedby and aria-invalid. The API is seeded from the tax client
// admin TextField and Field (onChange(value)); styled by @gemsforge/tokens .gf-field, .gf-label, .gf-input,
// .gf-hint, .gf-error. The password and search kinds come from the form kit (GemsForge/ui#9).
import { forwardRef, type InputHTMLAttributes, type Ref, type TextareaHTMLAttributes } from 'react';
import { FieldError, Input, Label, Text, TextArea, TextField as RACTextField } from 'react-aria-components';
import { cx } from '../../internal/cx.js';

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

/** Extra props (name, maxLength, autoComplete, …) go on the control, as on a native input. */
type NativeProps = Omit<
  InputHTMLAttributes<HTMLInputElement> & TextareaHTMLAttributes<HTMLTextAreaElement>,
  'onChange' | 'value' | 'defaultValue' | 'type' | 'children' | 'width' | 'className' | 'style' | 'required' | 'disabled' | 'readOnly'
>;

export interface TextFieldProps extends NativeProps {
  /** Visible label. Required even when hidden. */
  label: string;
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
  /** Help text under the label (RAC Text slot="description"), tied with aria-describedby. */
  hint?: string;
  /** Error text (RAC FieldError): sets aria-invalid and is announced. The browser also treats the field as invalid, so clear it when the value changes. */
  error?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  placeholder?: string;
  /** Class names for the wrapper (.gf-field). */
  className?: string;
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
    id,
    className,
    ...rest
  },
  ref,
) {
  const controlClass = cx('gf-input', width !== 'long' && `gf-input--${width}`);
  return (
    <RACTextField
      id={id}
      className={cx('gf-field', className)}
      value={value}
      defaultValue={defaultValue}
      onChange={onChange}
      isRequired={required}
      isDisabled={disabled}
      isReadOnly={readOnly}
      isInvalid={Boolean(error)}
    >
      <Label className={cx('gf-label', !showLabel && 'gf-visually-hidden')}>
        {label}
        {required && (
          <span className="gf-required" aria-hidden="true">
            *
          </span>
        )}
      </Label>
      {hint && (
        <Text slot="description" elementType="p" className="gf-hint">
          {hint}
        </Text>
      )}
      {multiline ? (
        <TextArea {...rest} ref={ref as Ref<HTMLTextAreaElement>} className={controlClass} placeholder={placeholder} />
      ) : (
        <Input {...(KINDS[kind] ?? KINDS.text)} {...rest} ref={ref as Ref<HTMLInputElement>} className={controlClass} placeholder={placeholder} />
      )}
      {/* RAC ties the error to the control (aria-describedby); role="alert" announces it when it appears. */}
      {error && (
        <FieldError elementType="p" className="gf-error">
          <span role="alert">{error}</span>
        </FieldError>
      )}
    </RACTextField>
  );
});
