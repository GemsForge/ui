// A jsdom window as globals, for tests that mount React Aria Components. Import it before React Aria:
// RAC picks useLayoutEffect (or a no-op for server rendering) when its modules load, by checking for
// a document, so the globals must exist first.
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://example.test/', pretendToBeVisual: true });
const { window } = dom;
Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
// React Aria checks DOM classes by global name (instanceof HTMLElement, NodeFilter, KeyboardEvent, …).
for (const name of Object.getOwnPropertyNames(window)) {
  if (/^(HTML|SVG|Node|Element|Event|KeyboardEvent|MouseEvent|PointerEvent|FocusEvent|InputEvent|UIEvent|CustomEvent|TreeWalker|MutationObserver|getComputedStyle|requestAnimationFrame|cancelAnimationFrame|DocumentFragment|ShadowRoot|Text$)/.test(name) && !(name in globalThis)) {
    globalThis[name] = typeof window[name] === 'function' && /^[a-z]/.test(name) ? window[name].bind(window) : window[name];
  }
}
// Node has its own CustomEvent, which jsdom elements refuse to dispatch; React Aria's focus restore uses it.
globalThis.CustomEvent = window.CustomEvent;
// jsdom elements have no scrollTo; React Aria scrolls the focused tag into view.
window.Element.prototype.scrollTo ??= () => {};
// jsdom has no CSS namespace; React Aria uses CSS.escape to read a CSP nonce from a <meta> tag.
globalThis.CSS ??= { escape: (value) => String(value).replace(/[^\w-]/g, (c) => `\\${c}`) };

export { window };
