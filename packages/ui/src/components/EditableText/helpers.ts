// Reading and writing the plain text of an editable element (GemsForge/ui#292). Browsers mark a line break as a
// newline or a <br>, and a text that ends in one needs an extra at the very end, or its last line doesn't show.

/** The element's plain text, whatever markup the browser left in it. */
export function readText(el: HTMLElement): string {
  let out = '';
  const walk = (node: Node) => {
    if (node.nodeName === 'BR') out += '\n';
    else if (node.nodeType === 3) out += node.nodeValue ?? '';
    else node.childNodes.forEach(walk);
  };
  walk(el);
  return out.replace(/\n$/, '');
}

/** Shows `value`, with the cursor at its end if the element has focus. */
export function writeText(el: HTMLElement, value: string): void {
  const doc = el.ownerDocument;
  el.textContent = value.endsWith('\n') ? `${value}\n` : value;
  if (doc.activeElement !== el) return;
  const range = doc.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  const selection = doc.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

/** Every run of spaces and line breaks becomes one space. */
export const oneLine = (s: string) => s.replace(/\s*\n\s*/g, ' ');

/** Types text at the cursor, so the browser's own undo still works. */
export function insertText(el: HTMLElement, value: string): void {
  if (value) el.ownerDocument.execCommand('insertText', false, value);
}
