'use client';
// IconButton (GemsForge/ui#239). Contract: contracts/IconButton.contract.json. The shared Button with an icon
// only, inside React Aria's TooltipTrigger: the name shows on hover and keyboard focus, Escape hides it, and
// the pointer can move onto it. Styled by @gemsforge/tokens .gf-icon-btn and .gf-tip.
import { forwardRef, useCallback, useState, type ReactNode, type Ref } from 'react';
import { Tooltip, TooltipTrigger } from 'react-aria-components';
import { Button, type ButtonProps } from '../Button/index.js';
import { cx } from '../../internal/cx.js';

export type IconButtonVariant = 'outline' | 'quiet';

/** Button's props, without the ones for text, links and layout. */
type FromButton = Omit<
  ButtonProps,
  | 'children' | 'variant' | 'label' | 'startIcon' | 'endIcon' | 'size' | 'fullWidth' | 'focusableWhenDisabled'
  | 'href' | 'target' | 'rel' | 'download' | 'hrefLang' | 'ping' | 'referrerPolicy'
>;

export interface IconButtonProps extends FromButton {
  /** The icon, for example an svg that draws in currentColor. */
  icon: ReactNode;
  /** The button's name: read out, and shown in the tooltip. */
  label: string;
  /** outline has a border; quiet has none, for a button that repeats. */
  variant?: IconButtonVariant;
}

/**
 * Where the tooltip opens: the nearest element with a theme of its own, so the tooltip gets the same colours.
 * `data-gf-portal` marks one that is themed in another way. Undefined means the page's body.
 */
function themedParent(el: HTMLElement | null): HTMLElement | undefined {
  const found = el?.closest<HTMLElement>('[data-theme], [data-mode], [data-gf-portal]');
  return found && found !== found.ownerDocument.documentElement ? found : undefined;
}

function assign<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === 'function') ref(value);
  else if (ref) ref.current = value;
}

/** A button with an icon only. Its name is read out, and shows on hover and keyboard focus. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, variant = 'outline', tone = 'neutral', className, ...rest },
  ref,
) {
  const [container, setContainer] = useState<HTMLElement>();
  const place = useCallback(
    (el: HTMLButtonElement | HTMLAnchorElement | null) => {
      assign(ref, el as HTMLButtonElement | null);
      if (el) setContainer(themedParent(el));
    },
    [ref],
  );
  return (
    <TooltipTrigger delay={400}>
      <Button
        {...rest}
        ref={place}
        variant={variant === 'quiet' ? 'ghost' : 'outline'}
        tone={tone}
        label={label}
        startIcon={icon}
        focusableWhenDisabled
        className={cx('gf-icon-btn', variant === 'quiet' && 'gf-icon-btn--quiet', variant === 'quiet' && tone === 'primary' && 'gf-icon-btn--accent', className)}
      />
      <Tooltip className="gf-tip" placement="bottom" offset={6} UNSTABLE_portalContainer={container}>
        {label}
      </Tooltip>
    </TooltipTrigger>
  );
});
