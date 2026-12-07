// Button (GemsForge/ui#7). Contract: contracts/Button.contract.json. Built on React Aria Components:
// RAC Button (press handling, pending state, focus ring data attributes) and RAC Link for href buttons.
// The API and look are seeded from the tax client admin Button (variant, tone, loading, fullWidth,
// type="button" default); styled by @gemsforge/tokens .gf-btn.
import { createElement as h, forwardRef } from 'react';
import { Button as RACButton, Link as RACLink } from 'react-aria-components';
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
  const cls = cx('gf-btn', CLASS[variant]?.[tone] ?? '', size === 'lg' && 'gf-btn--lg', fullWidth && 'gf-btn--block', className);
  const content = [
    loading ? h('span', { key: 'spinner', className: 'gf-spinner', 'aria-hidden': 'true' }) : icon('start', startIcon),
    children,
    icon('end', endIcon),
  ];
  const { 'aria-disabled': _ariaDisabled, ...domProps } = rest;

  if (href !== undefined) {
    // A blocked link drops its href so no click (middle-click included) can follow it. It needs no press
    // handling, so it is a plain <a>: one tab stop with role="link" and aria-disabled, so it can explain why.
    if (blocked) {
      return h('a', { ...domProps, ref, className: cls, 'aria-label': label, role: 'link', tabIndex: 0, 'aria-disabled': 'true' }, ...content);
    }
    return h(RACLink, { ...domProps, ref, href, className: cls, 'aria-label': label, onPress, onClick }, ...content);
  }

  // RAC Button: disabled sets the native attribute (skipped by Tab). Loading is RAC's pending state:
  // focusable, aria-disabled, presses ignored, a submit button stops submitting, and the new state is
  // announced. Focusable-disabled keeps aria-disabled, drops the press handlers and never submits.
  return h(
    RACButton,
    {
      ...domProps,
      ref,
      className: cls,
      type: softDisabled ? 'button' : type,
      'aria-label': label,
      'aria-pressed': pressed === undefined ? undefined : Boolean(pressed),
      'aria-disabled': softDisabled ? 'true' : undefined,
      isDisabled: disabled && !softDisabled,
      isPending: loading && !disabled && !softDisabled,
      onPress: blocked ? undefined : onPress,
      onClick: blocked ? undefined : onClick,
    },
    ...content,
  );
});
