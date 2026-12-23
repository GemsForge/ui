// Module hooks that load @gemsforge/ui the way a React Server Components bundler does (GemsForge/ui#129):
// a built module that starts with the 'use client' directive is not run on the server. It becomes a
// module of client references, one per export, so a server component can render it (the client loads the
// real code) but can't call it or read its values. Every other module runs as it is, under the
// react-server condition, where React has no createContext, useState or useEffect.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { clientExports, isClientModule } from './directives.mjs';

const DIST = new URL('../../../dist/', import.meta.url).href;

export async function load(url, context, nextLoad) {
  if (!url.startsWith(DIST) || !url.endsWith('.js')) return nextLoad(url, context);
  const source = readFileSync(fileURLToPath(url), 'utf8');
  if (!isClientModule(source)) return nextLoad(url, context);
  const names = clientExports(source);
  const lines = [
    'const ref = (name) => {',
    '  const f = () => { throw new Error(`${name} is a client reference: it runs on the client, not in a server component`); };',
    `  Object.defineProperties(f, { $$typeof: { value: Symbol.for('react.client.reference') }, $$id: { value: ${JSON.stringify(url)} + '#' + name }, displayName: { value: name } });`,
    '  return f;',
    '};',
    ...names.map((n) => `export const ${n} = ref(${JSON.stringify(n)});`),
  ];
  return { format: 'module', source: lines.join('\n'), shortCircuit: true };
}
