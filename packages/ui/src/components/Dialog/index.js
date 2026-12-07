// Dialog (GemsForge/ui#7). Contract: contracts/Dialog.contract.json. Built on React Aria Components:
// RAC ModalOverlay + Modal + Dialog + Heading. RAC renders it in a portal, hides the page behind from
// assistive technology, contains Tab inside, closes on Escape (and a press outside) when dismissible,
// and returns focus to the control that had it before. Styled by @gemsforge/tokens .gf-dialog.
import { createElement as h, useId, useLayoutEffect, useRef } from 'react';
import { Button as RACButton, Dialog as RACDialog, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { cx } from '../../internal/cx.js';

// Runs inside the dialog, so its effect runs before RAC's own "focus the dialog" effect: when
// initialFocus points at an element, focus lands there and RAC leaves it.
function InitialFocus({ target }) {
  useLayoutEffect(() => {
    target?.current?.focus();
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
}) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const descriptionId = `${useId()}-description`;
  return h(
    ModalOverlay,
    {
      isOpen: Boolean(open),
      onOpenChange: (isOpen) => {
        if (!isOpen) onCloseRef.current?.();
      },
      isDismissable: dismissible,
      isKeyboardDismissDisabled: !dismissible,
      className: 'gf-dialog-overlay',
    },
    h(
      Modal,
      { className: cx('gf-dialog', width !== 'md' && `gf-dialog--${width}`, tone === 'danger' && 'gf-dialog--danger', className) },
      h(
        RACDialog,
        { ...rest, className: 'gf-dialog__inner', 'aria-describedby': description ? descriptionId : undefined },
        h(
          'div',
          { className: 'gf-dialog__header' },
          h(Heading, { slot: 'title', level: 2, className: 'gf-dialog__title' }, title),
          dismissible &&
            h(RACButton, { slot: 'close', className: 'gf-dialog__close', 'aria-label': closeLabel }, h('span', { 'aria-hidden': 'true' }, '×')),
        ),
        description && h('p', { id: descriptionId, className: 'gf-dialog__description' }, description),
        children && h('div', { className: 'gf-dialog__body' }, children),
        actions && h('div', { className: 'gf-dialog__actions' }, actions),
        initialFocus && h(InitialFocus, { target: initialFocus }),
      ),
    ),
  );
}
