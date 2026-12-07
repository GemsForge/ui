// TextField (GemsForge/ui#7). Contract: contracts/TextField.contract.json. Seeded from the tax client
// admin TextField and Field (label tied to the control, hint tied with aria-describedby, onChange(value));
// styled by @gemsforge/tokens .gf-field, .gf-label, .gf-input, .gf-hint, .gf-error.
import { createElement as h, forwardRef, useId } from 'react';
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
  const control = h(multiline ? 'textarea' : 'input', {
    ...(multiline ? {} : KINDS[kind] ?? KINDS.text),
    ...rest,
    ref,
    id,
    className: cx('gf-input', width !== 'long' && `gf-input--${width}`),
    value,
    defaultValue,
    placeholder,
    required: required || undefined,
    disabled: disabled || undefined,
    readOnly: readOnly || undefined,
    'aria-invalid': error ? 'true' : undefined,
    'aria-describedby': describedBy,
    onChange: onChange ? (event) => onChange(event.target.value) : undefined,
  });
  return h(
    'div',
    { className: cx('gf-field', className) },
    h(
      'label',
      { className: cx('gf-label', !showLabel && 'gf-visually-hidden'), htmlFor: id },
      label,
      required && h('span', { className: 'gf-required', 'aria-hidden': 'true' }, '*'),
    ),
    hint && h('p', { className: 'gf-hint', id: hintId }, hint),
    control,
    error && h('p', { className: 'gf-error', id: errorId, role: 'alert' }, error),
  );
});
