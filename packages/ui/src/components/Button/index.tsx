'use client';
// Button (GemsForge/ui#7). Contract: contracts/Button.contract.json. Built on React Aria Components:
// RAC Button (press handling, pending state, focus ring data attributes) and RAC Link for href buttons.
// The API and look are seeded from the tax client admin Button (variant, tone, loading, fullWidth,
// type="button" default); styled by @gemsforge/tokens .gf-btn.
import { forwardRef, type CSSProperties, type MouseEvent, type ReactNode, type Ref } from 'react';
import { Button as RACButton, Link as RACLink, type ButtonProps as RACButtonProps, type LinkProps as RACLinkProps, type PressEvent } from 'react-aria-components';
import { useAnnouncementCleanup } from '../../internal/announcements.js';
import { cx } from '../../internal/cx.js';

export type ButtonVariant = 'solid' | 'outline' | 'ghost';
export type ButtonTone = 'primary' | 'neutral' | 'danger';

const CLASS: Record<ButtonVariant, Record<ButtonTone, string>> = {
  solid: { primary: '', neutral: 'gf-btn--dark', danger: 'gf-btn--danger' },
  outline: { primary: 'gf-btn--outline', neutral: 'gf-btn--secondary', danger: 'gf-btn--outline-danger' },
  ghost: { primary: 'gf-btn--ghost', neutral: 'gf-btn--ghost', danger: 'gf-btn--ghost gf-btn--ghost-danger' },
};

/** The React Aria Button props a Button passes through (id, data-*, aria-*, form, name, value, events, …). */
type PassThrough = Omit<RACButtonProps, 'children' | 'className' | 'style' | 'isDisabled' | 'isPending' | 'onPress' | 'onClick' | 'type' | 'slot' | 'render' | 'aria-label' | 'aria-pressed' | 'aria-disabled'>;

export interface ButtonProps extends PassThrough, Pick<RACLinkProps, 'target' | 'rel' | 'download' | 'hrefLang' | 'ping' | 'referrerPolicy'> {
  /** The label text. Optional only for an icon-only button with `label`. */
  children?: ReactNode;
  /** Visual weight: solid for the main action, outline for secondary actions, ghost on images or dark bands. */
  variant?: ButtonVariant;
  /** Meaning. Danger only for destructive actions, and never as the only cue. */
  tone?: ButtonTone;
  /** md is 36px and lg is 44px with a mouse; 44px and 52px on touch screens and phones. */
  size?: 'md' | 'lg';
  /** Native type; defaults to button so it never submits a form by accident. */
  type?: 'button' | 'submit' | 'reset';
  /** React Aria press: click, tap, Enter or Space. Not called while disabled or loading. */
  onPress?: (event: PressEvent) => void;
  /** Also runs on every press (React Aria creates a click for keyboard presses). Prefer onPress. */
  onClick?: (event: MouseEvent<Element>) => void;
  /** Renders the button as a link to this address. */
  href?: string;
  /** Decorative icon before the label. */
  startIcon?: ReactNode;
  /** Decorative icon after the label. */
  endIcon?: ReactNode;
  /** Accessible name for an icon-only button. */
  label?: string;
  /** React Aria's pending state: spinner, aria-disabled, stays focusable, ignores presses, never submits. */
  loading?: boolean;
  /** Not available: the native disabled attribute (skipped by Tab) unless focusableWhenDisabled is set. */
  disabled?: boolean;
  /** With disabled, keeps the button focusable: aria-disabled="true" instead of the native attribute; presses are ignored. */
  focusableWhenDisabled?: boolean;
  /** Makes the button a toggle with aria-pressed. */
  pressed?: boolean;
  fullWidth?: boolean;
  /** Keeps the button focusable but unavailable, like focusableWhenDisabled. */
  'aria-disabled'?: boolean | 'true' | 'false';
  className?: string;
  style?: CSSProperties;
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
    'aria-disabled': ariaDisabledProp,
    target,
    rel,
    download,
    hrefLang,
    ping,
    referrerPolicy,
    ...rest
  },
  ref,
) {
  useAnnouncementCleanup(loading);
  // Focusable disabled: the caller asked for it, or passed aria-disabled itself. Either way presses are ignored.
  const ariaDisabled = ariaDisabledProp === true || ariaDisabledProp === 'true';
  const softDisabled = (disabled && focusableWhenDisabled) || ariaDisabled;
  const blocked = disabled || loading || ariaDisabled;
  const cls = cx('gf-btn', CLASS[variant]?.[tone] ?? '', size === 'lg' && 'gf-btn--lg', fullWidth && 'gf-btn--block', className);
  const content = (
    <>
      {loading ? <span className="gf-spinner" aria-hidden="true" /> : icon(startIcon)}
      {children}
      {icon(endIcon)}
    </>
  );

  if (href !== undefined) {
    // A blocked link drops its href so no click (middle-click included) can follow it. It needs no press
    // handling, so it is a plain <a>: one tab stop with role="link" and aria-disabled, so it can explain why.
    if (blocked) {
      return (
        <a id={rest.id} style={rest.style} ref={ref as Ref<HTMLAnchorElement>} className={cls} aria-label={label} aria-describedby={rest['aria-describedby']} role="link" tabIndex={0} aria-disabled="true">
          {content}
        </a>
      );
    }
    return (
      <RACLink
        id={rest.id}
        style={rest.style}
        aria-labelledby={rest['aria-labelledby']}
        aria-describedby={rest['aria-describedby']}
        ref={ref as Ref<HTMLAnchorElement>}
        href={href}
        target={target}
        rel={rel}
        download={download}
        hrefLang={hrefLang}
        ping={ping}
        referrerPolicy={referrerPolicy}
        className={cls}
        aria-label={label}
        onPress={onPress}
        onClick={onClick}
      >
        {content}
      </RACLink>
    );
  }

  // RAC Button: disabled sets the native attribute (skipped by Tab). Loading is RAC's pending state:
  // focusable, aria-disabled, presses ignored, a submit button stops submitting, and the new state is
  // announced. Focusable-disabled keeps aria-disabled, drops the press handlers and never submits.
  return (
    <RACButton
      {...rest}
      ref={ref as Ref<HTMLButtonElement>}
      className={cls}
      type={softDisabled ? 'button' : type}
      aria-label={label}
      aria-pressed={pressed === undefined ? undefined : pressed}
      aria-disabled={softDisabled ? 'true' : undefined}
      isDisabled={disabled && !softDisabled}
      isPending={loading && !disabled && !softDisabled}
      onPress={blocked ? undefined : onPress}
      onClick={blocked ? undefined : onClick}
    >
      {content}
    </RACButton>
  );
});
