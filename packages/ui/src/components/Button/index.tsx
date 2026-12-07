// Button (GemsForge/ui#7). Contract: contracts/Button.contract.json. Seeded from the tax client admin
// Button (variant, tone, loading, fullWidth, type="button" default); styled by @gemsforge/tokens .gf-btn.
import { forwardRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type MouseEvent, type ReactNode, type Ref } from 'react';
import { cx } from '../../internal/cx.js';

export type ButtonVariant = 'solid' | 'outline' | 'ghost';
export type ButtonTone = 'primary' | 'neutral' | 'danger';

const CLASS: Record<ButtonVariant, Record<ButtonTone, string>> = {
  solid: { primary: '', neutral: 'gf-btn--dark', danger: 'gf-btn--danger' },
  outline: { primary: 'gf-btn--outline', neutral: 'gf-btn--secondary', danger: 'gf-btn--outline-danger' },
  ghost: { primary: 'gf-btn--ghost', neutral: 'gf-btn--ghost', danger: 'gf-btn--ghost gf-btn--ghost-danger' },
};

type NativeProps = Omit<ButtonHTMLAttributes<HTMLButtonElement> & AnchorHTMLAttributes<HTMLAnchorElement>, 'type' | 'children' | 'onClick'>;

export interface ButtonProps extends NativeProps {
  /** The label text. Optional only for an icon-only button with `label`. */
  children?: ReactNode;
  /** Visual weight: solid for the main action, outline for secondary actions, ghost on images or dark bands. */
  variant?: ButtonVariant;
  /** Meaning. Danger only for destructive actions, and never as the only cue. */
  tone?: ButtonTone;
  /** md is 44px, lg is 52px; both meet the touch target. */
  size?: 'md' | 'lg';
  /** Native type; defaults to button so it never submits a form by accident. */
  type?: 'button' | 'submit' | 'reset';
  /** Click, Enter or Space. Not called while disabled or loading. */
  onPress?: (event: MouseEvent<HTMLElement>) => void;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  /** Renders the button as a link to this address. */
  href?: string;
  /** Decorative icon before the label. */
  startIcon?: ReactNode;
  /** Decorative icon after the label. */
  endIcon?: ReactNode;
  /** Accessible name for an icon-only button. */
  label?: string;
  /** Shows the spinner, sets aria-busy and ignores presses; stays focusable. */
  loading?: boolean;
  /** Not available: the native disabled attribute (skipped by Tab) unless focusableWhenDisabled is set. */
  disabled?: boolean;
  /** With disabled, keeps the button focusable: aria-disabled="true" instead of the native attribute; presses are ignored. */
  focusableWhenDisabled?: boolean;
  /** Makes the button a toggle with aria-pressed. */
  pressed?: boolean;
  fullWidth?: boolean;
}

const icon = (node: ReactNode) =>
  node ? (
    <span className="gf-btn__icon" aria-hidden="true">
      {node}
    </span>
  ) : null;

/**
 * The one button for actions. `variant` is visual weight (solid, outline, ghost), `tone` is meaning
 * (primary, neutral, danger). Set `href` to render a link that looks like a button.
 */
export const Button = forwardRef<HTMLButtonElement | HTMLAnchorElement, ButtonProps>(function Button(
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
  const handle = (event: MouseEvent<HTMLElement>) => {
    if (blocked) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
    onPress?.(event);
  };
  const props = {
    ...rest,
    className: cx('gf-btn', CLASS[variant]?.[tone] ?? '', size === 'lg' && 'gf-btn--lg', fullWidth && 'gf-btn--block', className),
    'aria-label': label,
    'aria-busy': loading ? ('true' as const) : undefined,
    'aria-pressed': pressed === undefined ? undefined : pressed ? ('true' as const) : ('false' as const),
    onClick: handle,
  };
  const content = (
    <>
      {loading ? <span className="gf-spinner" aria-hidden="true" /> : icon(startIcon)}
      {children}
      {icon(endIcon)}
    </>
  );
  if (href !== undefined) {
    // A blocked link drops its href so no click (middle-click included) can follow it. It stays one tab
    // stop with role="link" and aria-disabled, so it can explain why; presses are ignored.
    if (blocked) {
      return (
        <a {...props} ref={ref as Ref<HTMLAnchorElement>} role="link" tabIndex={0} aria-disabled="true">
          {content}
        </a>
      );
    }
    return (
      <a {...props} ref={ref as Ref<HTMLAnchorElement>} href={href}>
        {content}
      </a>
    );
  }
  // Loading keeps the button focusable (aria-busy, presses ignored). Disabled uses the native attribute,
  // unless focusableWhenDisabled (or aria-disabled) keeps it focusable with aria-disabled instead.
  return (
    <button
      {...props}
      ref={ref as Ref<HTMLButtonElement>}
      type={type}
      disabled={(disabled && !softDisabled) || undefined}
      aria-disabled={softDisabled ? 'true' : undefined}
    >
      {content}
    </button>
  );
});
