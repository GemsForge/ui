// TextField (GemsForge/ui#7). Contract: contracts/TextField.contract.json. Built on React Aria Components:
// RAC TextField ties the Label, the Input or TextArea, the hint (Text slot="description") and the error
// (FieldError) together with ids, aria-describedby and aria-invalid. The API is seeded from the tax client
// admin TextField and Field (onChange(value)); styled by @gemsforge/tokens .gf-field, .gf-label, .gf-input,
// .gf-hint, .gf-error.
import { createElement as h, forwardRef } from 'react';
import { FieldError, Input, Label, Text, TextArea, TextField as RACTextField } from 'react-aria-components';
import { cx } from '../../internal/cx.js';

const KINDS = {
  text: { type: 'text' },
  number: { type: 'text', inputMode: 'decimal' },
  email: { type: 'email', inputMode: 'email', autoComplete: 'email' },
  phone: { type: 'tel', inputMode: 'tel', autoComplete: 'tel' },
  url: { type: 'url', inputMode: 'url', autoComplete: 'url' },
};

/** A labelled text input or textarea, with optional hint and error text. */
export const TextField = forwardRef(function TextField(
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
  // Extra props (name, maxLength, autoComplete, …) go on the control, as on a native input.
  const control = multiline
    ? h(TextArea, { ...rest, ref, className: controlClass, placeholder })
    : h(Input, { ...(KINDS[kind] ?? KINDS.text), ...rest, ref, className: controlClass, placeholder });
  return h(
    RACTextField,
    {
      id,
      className: cx('gf-field', className),
      value,
      defaultValue,
      onChange,
      isRequired: required,
      isDisabled: disabled,
      isReadOnly: readOnly,
      isInvalid: Boolean(error),
    },
    h(
      Label,
      { className: cx('gf-label', !showLabel && 'gf-visually-hidden') },
      label,
      required && h('span', { className: 'gf-required', 'aria-hidden': 'true' }, '*'),
    ),
    hint && h(Text, { slot: 'description', elementType: 'p', className: 'gf-hint' }, hint),
    control,
    // RAC ties the error to the control (aria-describedby); role="alert" announces it when it appears.
    error && h(FieldError, { elementType: 'p', className: 'gf-error' }, h('span', { role: 'alert' }, error)),
  );
});
