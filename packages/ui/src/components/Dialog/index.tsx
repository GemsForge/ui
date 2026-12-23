'use client';
// Dialog (GemsForge/ui#7). Contract: contracts/Dialog.contract.json. Built on React Aria Components:
// RAC ModalOverlay + Modal + Dialog + Heading. RAC renders it in a portal, hides the page behind from
// assistive technology, contains Tab inside, closes on Escape (and a press outside) when dismissible,
// and returns focus to the control that had it before. Styled by @gemsforge/tokens .gf-dialog.
import { useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Button as RACButton, Dialog as RACDialog, Heading, Modal, ModalOverlay, type DialogProps as RACDialogProps } from 'react-aria-components';
import { cx } from '../../internal/cx.js';

type PassThrough = Omit<RACDialogProps, 'children' | 'className' | 'style' | 'render' | 'slot' | 'aria-describedby'>;

export interface DialogProps extends PassThrough {
  /** Controlled by the parent. */
  open: boolean;
  /** Runs on Escape, a press outside and the close button (when dismissible). Set `open` to false here. */
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  /** Buttons, main action last. */
  actions?: ReactNode;
  width?: 'sm' | 'md' | 'lg';
  tone?: 'neutral' | 'danger';
  /** When false, Escape and a press outside do nothing and there is no close button. */
  dismissible?: boolean;
  /** The element to focus on open; without it React Aria focuses the dialog itself. */
  initialFocus?: RefObject<HTMLElement | null>;
  /** Accessible name of the close button. */
  closeLabel?: string;
  /** Class names for the dialog box (.gf-dialog). */
  className?: string;
  children?: ReactNode;
}

// Runs inside the dialog, so its effect runs before RAC's own "focus the dialog" effect: when
// initialFocus points at an element, focus lands there and RAC leaves it.
function InitialFocus({ target }: { target: RefObject<HTMLElement | null> }) {
  useLayoutEffect(() => {
    target.current?.focus();
  }, [target]);
  return null;
}

/**
 * A modal dialog. The parent owns `open` and sets it to false in `onClose`, which runs on Escape, a press
 * outside and the close button (when dismissible). Put the buttons in `actions`, main action last.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  actions,
  width = 'md',
  tone = 'neutral',
  dismissible = true,
  initialFocus,
  closeLabel = 'Close',
  className,
  children,
  ...rest
}: DialogProps) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const descriptionId = `${useId()}-description`;
  return (
    <ModalOverlay
      isOpen={Boolean(open)}
      onOpenChange={(isOpen) => {
        if (!isOpen) onCloseRef.current?.();
      }}
      isDismissable={dismissible}
      isKeyboardDismissDisabled={!dismissible}
      className="gf-dialog-overlay"
    >
      <Modal className={cx('gf-dialog', width !== 'md' && `gf-dialog--${width}`, tone === 'danger' && 'gf-dialog--danger', className)}>
        <RACDialog {...rest} className="gf-dialog__inner" aria-describedby={description ? descriptionId : undefined}>
          <div className="gf-dialog__header">
            <Heading slot="title" level={2} className="gf-dialog__title">
              {title}
            </Heading>
            {dismissible && (
              <RACButton slot="close" className="gf-dialog__close" aria-label={closeLabel}>
                <span aria-hidden="true">×</span>
              </RACButton>
            )}
          </div>
          {description && (
            <p id={descriptionId} className="gf-dialog__description">
              {description}
            </p>
          )}
          {children && <div className="gf-dialog__body">{children}</div>}
          {actions && <div className="gf-dialog__actions">{actions}</div>}
          {initialFocus && <InitialFocus target={initialFocus} />}
        </RACDialog>
      </Modal>
    </ModalOverlay>
  );
}
