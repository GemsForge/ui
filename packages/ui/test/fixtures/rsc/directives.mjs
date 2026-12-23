// Reads the 'use client' directive and the exports of a built module (GemsForge/ui#129). tsc keeps a
// directive as the first statement of its output; comments may come before it.

/** True when the module's first statement is the 'use client' directive. */
export function isClientModule(source) {
  const body = source.replace(/^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*/, '');
  return /^(['"])use client\1\s*;?/.test(body);
}

/** The names a built module exports (tsc output: export function/const/class, export { a, b as c }). */
export function clientExports(source) {
  const names = new Set();
  for (const m of source.matchAll(/^export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm)) names.add(m[1]);
  for (const m of source.matchAll(/^export\s*\{([^}]*)\}/gm)) {
    for (const part of m[1].split(',')) {
      const name = part.trim().split(/\s+as\s+/).pop()?.trim();
      if (name) names.add(name);
    }
  }
  if (/^export\s+default\b/m.test(source)) names.add('default');
  return [...names];
}
