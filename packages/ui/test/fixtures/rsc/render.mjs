// Imports @gemsforge/ui under the react-server condition (run with register.mjs) and renders server-safe
// parts the way a server component would (GemsForge/ui#129). Prints JSON for server-components.test.mjs.
// The renderer is deliberately small: it calls server components, writes host elements as HTML, leaves a
// marker for client components, and fails on what React Server Components reject (an event handler on an
// element, a function passed to a client component).
import * as React from 'react';
import { jsx } from 'react/jsx-runtime';

const ui = await import('@gemsforge/ui');
const theme = await import('@gemsforge/ui/theme');

// React's server build reads hooks from its dispatcher, which a server renderer sets. Server components
// may only use useId, useMemo, useCallback and use, so that's all this one gives them.
let ids = 0;
React.__SERVER_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE.H = {
  useId: () => `\u00abs${ids++}\u00bb`,
  useMemo: (create) => create(),
  useCallback: (fn) => fn,
  useDebugValue: () => {},
  use: () => { throw new Error('use() is not supported by this test renderer'); },
};

const CLIENT = Symbol.for('react.client.reference');
const FORWARD_REF = Symbol.for('react.forward_ref');
const MEMO = Symbol.for('react.memo');
const VOID = new Set(['area', 'br', 'col', 'hr', 'img', 'input', 'link', 'meta', 'source', 'wbr']);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const isClient = (v) => typeof v === 'function' && v.$$typeof === CLIENT;

function render(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return esc(node);
  if (Array.isArray(node)) return node.map(render).join('');
  const { type, props } = node;
  if (type === React.Fragment) return render(props.children);
  if (typeof type === 'string') {
    let attrs = '';
    for (const [k, v] of Object.entries(props)) {
      if (k === 'children' || k === 'dangerouslySetInnerHTML' || v == null || v === false) continue;
      if (typeof v === 'function') throw new Error(`<${type} ${k}>: a function on an element can't be sent from a server component`);
      const name = k === 'className' ? 'class' : k === 'htmlFor' ? 'for' : k;
      const value = k === 'style' && typeof v === 'object' ? Object.entries(v).map(([p, x]) => `${p}:${x}`).join(';') : v;
      attrs += value === true ? ` ${name}` : ` ${name}="${esc(value)}"`;
    }
    if (VOID.has(type)) return `<${type}${attrs}>`;
    const inner = props.dangerouslySetInnerHTML?.__html ?? render(props.children);
    return `<${type}${attrs}>${inner}</${type}>`;
  }
  if (isClient(type)) {
    for (const [k, v] of Object.entries(props)) if (typeof v === 'function') throw new Error(`<${type.displayName} ${k}>: a function can't be passed to a client component`);
    return `<!--client:${type.displayName}-->${render(props.children)}<!--/client-->`;
  }
  if (type?.$$typeof === FORWARD_REF) return render(type.render(props, null));
  if (type?.$$typeof === MEMO) return render(jsx(type.type, props));
  if (typeof type === 'function') return render(type(props));
  throw new Error(`unknown element type ${String(type)}`);
}

const kind = (v) => (isClient(v) ? 'client' : typeof v === 'function' || v?.$$typeof === FORWARD_REF ? 'server' : 'value');
const kinds = Object.fromEntries([...Object.entries(ui), ...Object.entries(theme)].map(([k, v]) => [k, kind(v)]));

const html = {
  card: render(jsx(ui.Card, { title: 'Weekly numbers', hint: 'Synthetic data', children: 'Seven stories closed.' })),
  tag: render(jsx(ui.Tag, { tone: 'ok', children: 'Shipped' })),
  banner: render(jsx(ui.BannerHeader, { title: 'Studio', kicker: 'GemsForge', children: 'A server-rendered banner.' })),
  lanes: render(jsx(ui.Lanes, { label: 'Delivery lanes', items: [{ lane: 'Design', steps: [{ caption: 'Now', text: 'Brief', tone: 'ok' }] }] })),
  cardWithButton: render(jsx(ui.Card, { title: 'Actions', children: jsx(ui.Button, { children: 'Save' }) })),
};

const values = {
  renewal: ui.renewalStatus('2027-01-10', '2027-01-01'),
  summary: ui.checklistSummary([{ title: 'a', done: true }, { title: 'b' }]),
  reach: [...ui.processMapReach([{ from: 'a', to: 'b' }], 'a')],
  toneWords: ui.DEFAULT_TONE_WORDS,
};

process.stdout.write(JSON.stringify({ kinds, html, values }));
