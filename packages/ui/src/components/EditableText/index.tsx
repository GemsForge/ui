'use client';
// EditableText (GemsForge/ui#292). Contract: contracts/EditableText.contract.json. One piece of plain text changed
// where it stands. The browser owns the text while someone types, and the app gets plain text after every change;
// React never renders the words as children, or it would move the cursor. Styled by @gemsforge/tokens .gf-editable.
import { createElement, useEffect, useLayoutEffect, useReducer, useRef, type ClipboardEvent, type HTMLAttributes, type KeyboardEvent } from 'react';
import { cx } from '../../internal/cx.js';
import { insertText, oneLine, readText, writeText } from './helpers.js';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export interface EditableTextProps extends Omit<HTMLAttributes<HTMLElement>, 'children' | 'onChange' | 'aria-label'> {
  /** What this text is, for example "Heading". Read out, since there is no visible label. */
  label: string;
  /** The text. The app holds it. */
  value: string;
  /** Called with the new plain text after every change. */
  onChange: (value: string) => void;
  /** The element around the text, so a heading stays a heading. Default span. */
  as?: 'span' | 'div' | 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
  /** Allow line breaks. Default false: Enter does nothing. */
  multiline?: boolean;
  /** Shown while the text is empty. Default: the label. */
  placeholder?: string;
  /** Shows the text without letting anyone change it. */
  readOnly?: boolean;
  /** Ids of a hint or an error about this text. */
  'aria-describedby'?: string;
  /** Marks the text as wrong; say why in an element named by aria-describedby. */
  invalid?: boolean;
}

/** Plain text you click and change in place. `className` and other attributes go on the outer element. */
export function EditableText({
  label, value, onChange, as = 'span', multiline = false, placeholder = label, readOnly = false, invalid = false,
  'aria-describedby': describedBy, className, ...rest
}: EditableTextProps) {
  const text = useRef<HTMLSpanElement>(null);
  const before = useRef(value);
  const first = useRef({ __html: escape(value) });
  const [, settle] = useReducer((n: number) => n + 1, 0);

  // After every render, show what the app holds: a reset, another field bound to the same value, or a change it refused.
  useIsomorphicLayoutEffect(() => {
    if (text.current && readText(text.current) !== value) writeText(text.current, value);
  });
  // Older browsers don't know plaintext-only and would leave the text fixed.
  useIsomorphicLayoutEffect(() => {
    const el = text.current;
    if (el && !readOnly && el.contentEditable !== 'plaintext-only') el.setAttribute('contenteditable', 'true');
  }, [readOnly]);

  const changed = () => {
    if (!text.current) return;
    const read = readText(text.current);
    onChange(multiline ? read : oneLine(read));
    settle();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.nativeEvent.isComposing) return; // Enter and Escape belong to the input method while it composes.
    if (e.key === 'Enter') {
      e.preventDefault();
      if (multiline) insertText(e.currentTarget, '\n');
    } else if (e.key === 'Escape' && value !== before.current) {
      e.preventDefault();
      e.stopPropagation(); // The first Escape undoes the edit; the next one may close a dialog around it.
      onChange(before.current);
      settle();
    } else if ((e.metaKey || e.ctrlKey) && /^[biu]$/i.test(e.key)) e.preventDefault();
  };
  const onPaste = (e: ClipboardEvent<HTMLElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n');
    insertText(e.currentTarget, multiline ? pasted : oneLine(pasted));
  };

  const editor = (
    <span
      ref={text}
      className="gf-editable__text"
      role="textbox"
      aria-label={label}
      aria-multiline={multiline || undefined}
      aria-readonly={readOnly || undefined}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      aria-placeholder={placeholder}
      data-placeholder={placeholder}
      data-empty={value === '' || undefined}
      tabIndex={0}
      contentEditable={readOnly ? undefined : 'plaintext-only'}
      suppressContentEditableWarning
      suppressHydrationWarning
      // The first paint and server HTML; the effect above keeps it in step afterwards.
      dangerouslySetInnerHTML={first.current}
      onFocus={() => { before.current = value; }}
      onInput={changed}
      onKeyDown={readOnly ? undefined : onKeyDown}
      onPaste={readOnly ? undefined : onPaste}
      onDrop={(e) => e.preventDefault()}
    />
  );
  return createElement(as, { ...rest, className: cx('gf-editable', className) }, editor);
}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
const escape = (s: string) => s.replace(/[&<>]/g, (c) => ENTITIES[c] ?? c);
