// Button (GemsForge/ui#7). Contract: contracts/Button.contract.json. Seeded from the tax client admin
// Button (variant, tone, loading, fullWidth, type="button" default); styled by @gemsforge/tokens .gf-btn.
import { createElement as h, forwardRef } from 'react';
import { cx } from '../../internal/cx.js';

const CLASS = {
  solid: { primary: '', neutral: 'gf-btn--dark', danger: 'gf-btn--danger' },
  outline: { primary: 'gf-btn--outline', neutral: 'gf-btn--secondary', danger: 'gf-btn--outline-danger' },
  ghost: { primary: 'gf-btn--ghost', neutral: 'gf-btn--ghost', danger: 'gf-btn--ghost gf-btn--ghost-danger' },
};

const icon = (key, node) => node && h('span', { key, className: 'gf-btn__icon', 'aria-hidden': 'true' }, node);

/**
 * The one button for actions. `variant` is visual weight (solid, outline, ghost), `tone` is meaning
 * (primary, neutral, danger). Set `href` to render a link that looks like a button.
 */
export const Button = forwardRef(function Button(
  {
    variant = 'solid',
    tone = 'primary',
    size = 'md',
    type = 'button',
    onPress,
    onClick,
    href,
    startIcon,
    endIcon,
    label,
    loading = false,
    disabled = false,
    focusableWhenDisabled = false,
    pressed,
    fullWidth = false,
    className,
    children,
    ...rest
  },
  ref,
) {
  // Focusable disabled: the caller asked for it, or passed aria-disabled itself. Either way presses are ignored.
  const ariaDisabled = rest['aria-disabled'] === true || rest['aria-disabled'] === 'true';
  const softDisabled = (disabled && focusableWhenDisabled) || ariaDisabled;
  const blocked = disabled || loading || ariaDisabled;
  const handle = (event) => {
    if (blocked) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
    onPress?.(event);
  };
  const props = {
    ...rest,
    ref,
    className: cx('gf-btn', CLASS[variant]?.[tone] ?? '', size === 'lg' && 'gf-btn--lg', fullWidth && 'gf-btn--block', className),
    'aria-label': label,
    'aria-busy': loading ? 'true' : undefined,
    'aria-pressed': pressed === undefined ? undefined : String(Boolean(pressed)),
    onClick: handle,
  };
  const content = [
    loading ? h('span', { key: 'spinner', className: 'gf-spinner', 'aria-hidden': 'true' }) : icon('start', startIcon),
    children,
    icon('end', endIcon),
  ];
  if (href !== undefined) {
    // A blocked link drops its href so no click (middle-click included) can follow it. It stays one tab
    // stop with role="link" and aria-disabled, so it can explain why; presses are ignored.
    if (blocked) return h('a', { ...props, role: 'link', tabIndex: 0, 'aria-disabled': 'true' }, ...content);
    return h('a', { ...props, href }, ...content);
  }
  // Loading keeps the button focusable (aria-busy, presses ignored). Disabled uses the native attribute,
  // unless focusableWhenDisabled (or aria-disabled) keeps it focusable with aria-disabled instead.
  return h(
    'button',
    {
      ...props,
      type,
      disabled: (disabled && !softDisabled) || undefined,
      'aria-disabled': softDisabled ? 'true' : undefined,
    },
    ...content,
  );
});
