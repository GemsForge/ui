// Dialog (GemsForge/ui#7). Contract: contracts/Dialog.contract.json. A controlled modal on the native
// <dialog> element: showModal() makes the page behind inert and traps Tab, Escape closes it when
// dismissible, and focus returns to the control that opened it. Styled by @gemsforge/tokens .gf-dialog.
import { useEffect, useId, useRef, type DialogHTMLAttributes, type ReactNode, type RefObject, type SyntheticEvent } from 'react';
import { cx } from '../../internal/cx.js';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function show(dialog: HTMLDialogElement): void {
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', ''); // environments without <dialog> support (jsdom)
}

function hide(dialog: HTMLDialogElement): void {
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
}

export interface DialogProps extends Omit<DialogHTMLAttributes<HTMLDialogElement>, 'title' | 'open' | 'onClose' | 'onCancel'> {
  /** Controlled by the parent. */
  open: boolean;
  /** Runs on Escape and on the close button (when dismissible). Set `open` to false here. */
  onClose?: () => void;
  title: ReactNode;
  description?: ReactNode;
  /** Buttons, main action last. */
  actions?: ReactNode;
  width?: 'sm' | 'md' | 'lg';
  tone?: 'neutral' | 'danger';
  /** When false, Escape does nothing and there is no close button. */
  dismissible?: boolean;
  /** The element to focus on open; defaults to the first focusable element in the body or actions. */
  initialFocus?: RefObject<HTMLElement | null>;
  /** Accessible name of the close button. */
  closeLabel?: string;
}

/**
 * A modal dialog. The parent owns `open` and sets it to false in `onClose`, which runs on Escape and
 * on the close button. Put the buttons in `actions`, main action last.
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
  const ref = useRef<HTMLDialogElement>(null);
  const returnTo = useRef<Element | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const id = useId();
  const titleId = `${id}-title`;
  const descriptionId = description ? `${id}-description` : undefined;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return undefined;
    returnTo.current = dialog.ownerDocument.activeElement;
    if (!dialog.hasAttribute('open')) show(dialog);
    const target: HTMLElement =
      initialFocus?.current ??
      dialog.querySelector<HTMLElement>(`.gf-dialog__body :is(${FOCUSABLE}), .gf-dialog__actions :is(${FOCUSABLE})`) ??
      dialog.querySelector<HTMLElement>(FOCUSABLE) ??
      dialog;
    target.focus();
    return () => {
      if (dialog.hasAttribute('open')) hide(dialog);
      const back = returnTo.current as HTMLElement | null;
      if (back && typeof back.focus === 'function' && back.isConnected) back.focus();
    };
  }, [open]);

  const onCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    // Escape: stay controlled. The parent closes the dialog through onClose.
    event.preventDefault();
    if (dismissible) onCloseRef.current?.();
  };
  const onNativeClose = () => {
    // The browser closed it on its own (for example a repeated Escape): keep the parent in step.
    if (open && ref.current && !ref.current.hasAttribute('open')) {
      if (dismissible) onCloseRef.current?.();
      else show(ref.current);
    }
  };

  return (
    <dialog
      {...rest}
      ref={ref}
      className={cx('gf-dialog', width !== 'md' && `gf-dialog--${width}`, tone === 'danger' && 'gf-dialog--danger', className)}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={onCancel}
      onClose={onNativeClose}
    >
      {open && (
        <div className="gf-dialog__inner">
          <div className="gf-dialog__header">
            <h2 id={titleId} className="gf-dialog__title">
              {title}
            </h2>
            {dismissible && (
              <button type="button" className="gf-dialog__close" aria-label={closeLabel} onClick={() => onCloseRef.current?.()}>
                <span aria-hidden="true">×</span>
              </button>
            )}
          </div>
          {description && (
            <p id={descriptionId} className="gf-dialog__description">
              {description}
            </p>
          )}
          {children && <div className="gf-dialog__body">{children}</div>}
          {actions && <div className="gf-dialog__actions">{actions}</div>}
        </div>
      )}
    </dialog>
  );
}
