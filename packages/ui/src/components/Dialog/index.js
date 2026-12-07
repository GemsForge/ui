// Dialog (GemsForge/ui#7). Contract: contracts/Dialog.contract.json. A controlled modal on the native
// <dialog> element: showModal() makes the page behind inert and traps Tab, Escape closes it when
// dismissible, and focus returns to the control that opened it. Styled by @gemsforge/tokens .gf-dialog.
import { createElement as h, useEffect, useId, useRef } from 'react';
import { cx } from '../../internal/cx.js';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function show(dialog) {
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', ''); // environments without <dialog> support (jsdom)
}

function hide(dialog) {
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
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
}) {
  const ref = useRef(null);
  const returnTo = useRef(null);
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
    const target =
      initialFocus?.current ??
      dialog.querySelector(`.gf-dialog__body :is(${FOCUSABLE}), .gf-dialog__actions :is(${FOCUSABLE})`) ??
      dialog.querySelector(FOCUSABLE) ??
      dialog;
    target.focus();
    return () => {
      if (dialog.hasAttribute('open')) hide(dialog);
      const back = returnTo.current;
      if (back && typeof back.focus === 'function' && back.isConnected) back.focus();
    };
  }, [open]);

  const onCancel = (event) => {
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

  return h(
    'dialog',
    {
      ...rest,
      ref,
      className: cx('gf-dialog', width !== 'md' && `gf-dialog--${width}`, tone === 'danger' && 'gf-dialog--danger', className),
      'aria-labelledby': titleId,
      'aria-describedby': descriptionId,
      onCancel,
      onClose: onNativeClose,
    },
    open &&
      h(
        'div',
        { className: 'gf-dialog__inner' },
        h(
          'div',
          { className: 'gf-dialog__header' },
          h('h2', { id: titleId, className: 'gf-dialog__title' }, title),
          dismissible &&
            h(
              'button',
              { type: 'button', className: 'gf-dialog__close', 'aria-label': closeLabel, onClick: () => onCloseRef.current?.() },
              h('span', { 'aria-hidden': 'true' }, '×'),
            ),
        ),
        description && h('p', { id: descriptionId, className: 'gf-dialog__description' }, description),
        children && h('div', { className: 'gf-dialog__body' }, children),
        actions && h('div', { className: 'gf-dialog__actions' }, actions),
      ),
  );
}
