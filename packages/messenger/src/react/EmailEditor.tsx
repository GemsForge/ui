'use client';
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import type { TemplateFormat, TemplatePreview } from '../types.js';
import { locked } from './parts.js';
import { detailName, type MessengerWords } from './words.js';

export interface EmailEditorHandle {
  /** Puts a detail where the cursor is. */
  insert(name: string): void;
}
export interface EmailEditorProps {
  /** Not `ref`, which React 18 keeps from components. */
  handle?: Ref<EmailEditorHandle>;
  /** From the server's template preview, already cleaned. A new object replaces what is on screen. */
  email: Pick<TemplatePreview, 'edit' | 'bare'>;
  format: TemplateFormat;
  label: string;
  readOnly: boolean;
  words: MessengerWords;
  onChange: (change: { body: string; format: TemplateFormat }) => void;
}

const WAS = 'data-msgr-was-';
const PLAIN = new Set(['P', 'DIV', 'BR', 'SPAN']);
/** Theme colours the details use. The frame can't see the site's own. */
const COLOURS = ['--tint', '--tint-line', '--heading'];
const LOOK = `
  [data-msgr-edit] { outline: 1px dashed var(--tint-line); outline-offset: 6px; min-height: 5em; cursor: text }
  [data-msgr-link] :is(a[href], a[${WAS}href]):not([style*="background:"], [style*="background-color:"]) { color: var(--msgr-link) }
  [data-msgr-edit]:focus { outline: 2px solid currentColor }
  [data-msgr-detail] { display: inline-block; padding: 0 .45em; border: 1px solid var(--tint-line); border-radius: .4em; background: var(--tint); color: var(--heading); font-weight: bold; line-height: 1.4; user-select: all }`;

/**
 * An invisible character kept behind a detail that no text follows. A browser has no place for the cursor there, so it
 * would go inside the detail, where nothing can be typed. It is taken out again when the email is read.
 */
const HOLD = '\ufeff';
const holdPlaces = (region: Element): void => {
  for (const el of region.querySelectorAll('[data-msgr-detail]')) if (el.nextSibling?.nodeType !== 3 || !el.nextSibling.textContent) el.after(HOLD);
};
/** The detail right before the cursor, when only the invisible character is between them. */
function heldDetail(selection: Selection | null): Element | null {
  const node = selection?.focusNode;
  if (node?.nodeType !== 3 || !node.textContent?.startsWith(HOLD) || selection!.focusOffset !== 1) return null;
  const before = node.previousSibling;
  return before?.nodeType === 1 && (before as Element).hasAttribute('data-msgr-detail') ? before as Element : null;
}
/** The invisible character takes no key press of its own: the arrow passes it, and Backspace takes the detail with it. */
function skipHold(event: KeyboardEvent, selection: Selection | null): void {
  if (event.key !== 'ArrowLeft' && event.key !== 'Backspace') return;
  const detail = heldDetail(selection);
  if (!detail || (event.key === 'Backspace' && !selection!.isCollapsed)) return;
  // The browser then does the rest of the key itself, so undo keeps working.
  if (event.key === 'Backspace') selection!.setBaseAndExtent(detail.parentNode!, [...detail.parentNode!.childNodes].indexOf(detail), selection!.focusNode!, 1);
  else selection!.modify(event.shiftKey ? 'extend' : 'move', 'backward', 'character');
}

const isPlain = (region: Element): boolean =>
  [...region.querySelectorAll('*')].every((el) => PLAIN.has(el.tagName) && (el.tagName !== 'SPAN' || el.hasAttribute('data-msgr-detail')));

function plainText(node: Node): string {
  if (node.nodeType === 3) return (node.textContent ?? '').replace(/[\s\u00a0]+/g, ' ');
  const inner = [...node.childNodes].map(plainText).join('');
  return node.nodeName === 'BR' ? '\n' : node.nodeName === 'P' ? `${inner}\n\n` : node.nodeName === 'DIV' ? `\n${inner}\n` : inner;
}

/** Takes `color` out of a link and what is inside it, down to where the owner chose a color or background: from there it is theirs. */
function dropColor(el: HTMLElement, color: string): void {
  const style = el.getAttribute('style') ?? '';
  if (style.includes('{{') || /background(?:-color)?:/.test(style) || (el.style.color && el.style.color !== color)) return;
  if (el.style.color) el.style.removeProperty('color');
  if (style && !el.getAttribute('style')) el.removeAttribute('style');
  for (const child of el.children) dropColor(child as HTMLElement, color);
}

/** What is on screen as a template: details become `{{name}}` again. Typed words stay text until something in them needs HTML. */
export function readEmail(region: HTMLElement, format: TemplateFormat): { body: string; format: TemplateFormat } {
  // In a page of its own that loads nothing: an image waiting for its detail must not ask the site for `{{name}}`.
  const inert = region.ownerDocument.implementation.createHTMLDocument('');
  const copy = inert.importNode(region, true);
  const texts = inert.createTreeWalker(copy, 4 /* text */);
  while (texts.nextNode()) texts.currentNode.nodeValue = texts.currentNode.nodeValue!.replaceAll(HOLD, '');
  for (const el of copy.querySelectorAll('[data-msgr-detail]')) el.replaceChildren(`{{${el.getAttribute('data-msgr-detail')}}}`);
  if (!copy.textContent?.trim() && !copy.querySelector('img')) return { body: '', format };
  if (format === 'text' && isPlain(copy)) return { body: plainText(copy).replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim(), format };
  for (const el of copy.querySelectorAll('[data-msgr-detail]')) el.replaceWith(...el.childNodes);
  for (const el of copy.querySelectorAll('*')) {
    for (const { name, value } of [...el.attributes]) {
      if (!name.startsWith(WAS)) continue;
      el.setAttribute(name.slice(WAS.length), value);
      el.removeAttribute(name);
    }
  }
  // A browser writes the color it shows into a link that is cut or copied. The email adds it by itself, so it isn't kept.
  const shown = inert.createElement('a');
  shown.style.color = region.getAttribute('data-msgr-link') ?? '';
  if (shown.style.color) for (const link of copy.querySelectorAll('a')) dropColor(link, shown.style.color);
  if (format !== 'page') return { body: copy.innerHTML, format: 'html' };
  const page = inert.createElement('div');
  page.setAttribute('style', region.getAttribute('data-msgr-edit') ?? '');
  page.innerHTML = copy.innerHTML;
  // The parser drops a <body> tag inside a page, so it is written by hand around the same attributes.
  return { body: page.outerHTML.replace(/^<div/, '<body').replace(/<\/div>$/, '</body>'), format };
}

/**
 * The email itself, to type in. It sits in a sandboxed frame without scripts, forms or pop-ups. The frame shares the site's
 * origin only so this component can read what was typed; nothing inside can run, and the server cleans it again on every use.
 */
export function EmailEditor({ handle, email, format, label, readOnly, words, onChange }: EmailEditorProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const place = useRef<Range | null>(null);
  const latest = useRef({ format, readOnly, onChange });
  latest.current = { format, readOnly, onChange };
  const region = (): HTMLElement | null => frame.current?.contentDocument?.querySelector<HTMLElement>('[data-msgr-edit]') ?? null;
  const changed = () => {
    const box = region();
    if (!box) return;
    holdPlaces(box);
    latest.current.onChange(readEmail(box, latest.current.format));
  };
  const lock = () => region()?.setAttribute('contenteditable', String(!latest.current.readOnly));
  useEffect(lock, [readOnly]);

  const makeDetail = (el: Element) => {
    el.setAttribute('contenteditable', 'false');
    el.textContent = detailName(words, el.getAttribute('data-msgr-detail')!.replace('?', ''));
  };
  const load = () => {
    const box = region();
    if (!box) return;
    const doc = box.ownerDocument;
    place.current = null;
    const theme = getComputedStyle(frame.current!);
    for (const name of COLOURS) doc.documentElement.style.setProperty(name, theme.getPropertyValue(name));
    doc.documentElement.style.setProperty('--msgr-link', box.getAttribute('data-msgr-link') ?? '');
    const style = doc.createElement('style');
    style.textContent = LOOK;
    doc.head.append(style);
    box.querySelectorAll('[data-msgr-detail]').forEach(makeDetail);
    holdPlaces(box);
    box.setAttribute('role', 'textbox');
    box.setAttribute('aria-multiline', 'true');
    box.setAttribute('aria-label', label);
    lock();
    box.addEventListener('input', changed);
    box.addEventListener('keydown', (event) => skipHold(event, doc.getSelection()));
    doc.addEventListener('selectionchange', () => {
      const selection = doc.getSelection();
      if (selection?.rangeCount && box.contains(selection.anchorNode)) place.current = selection.getRangeAt(0).cloneRange();
    });
  };

  useImperativeHandle(handle, () => ({
    insert(name) {
      const box = region();
      if (!box || latest.current.readOnly) return;
      const doc = box.ownerDocument;
      const detail = doc.createElement('span');
      detail.setAttribute('data-msgr-detail', name);
      makeDetail(detail);
      let range = place.current;
      if (!range || !box.contains(range.commonAncestorContainer)) {
        // Nowhere chosen yet: the end of the last paragraph.
        range = doc.createRange();
        range.selectNodeContents(box.lastElementChild?.tagName === 'P' ? box.lastElementChild : box);
        range.collapse(false);
      }
      range.deleteContents();
      range.insertNode(detail);
      holdPlaces(box);
      const behind = detail.nextSibling!;
      range.setStart(behind, behind.textContent!.startsWith(HOLD) ? 1 : 0);
      range.collapse(true);
      box.focus();
      const selection = doc.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      place.current = range.cloneRange();
      changed();
    },
  }));

  // `key` makes a new frame for a new email, also when its words are the same as before.
  return <EditorFrame key={keyOf(email)} frame={frame} html={email.edit} bare={email.bare} label={label} onLoad={load} />;
}

const keys = new WeakMap<object, number>();
let count = 0;
const keyOf = (email: object): number => { if (!keys.has(email)) keys.set(email, ++count); return keys.get(email)!; };

function EditorFrame({ frame, html, bare, label, onLoad }: { frame: Ref<HTMLIFrameElement>; html: string; bare: boolean; label: string; onLoad: () => void }) {
  return <iframe ref={frame} className="msgr-email" title={label} sandbox="allow-same-origin" referrerPolicy="no-referrer" srcDoc={locked(html, bare)} onLoad={onLoad} />;
}
