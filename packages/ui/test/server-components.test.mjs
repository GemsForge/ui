// Server components (GemsForge/ui#129): a React Server Component can import @gemsforge/ui. Modules that need
// the client (hooks, context, event handlers, React Aria, react-hook-form) start with 'use client', which
// tsc keeps in dist/; every module a server component reaches without crossing that boundary uses only what
// React's server build has. Runs on the built output, like the other tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { clientExports, isClientModule } from './fixtures/rsc/directives.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const DIST = here('../dist');
const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.js') ? [join(dir, e.name)] : []));
const built = files(DIST).map((path) => ({ path, name: relative(DIST, path), source: readFileSync(path, 'utf8') }));
const byPath = new Map(built.map((m) => [m.path, m]));

// What a server component can't use: React's server build has none of these hooks or createContext.
const CLIENT_HOOKS = /\b(createContext|useState|useEffect|useLayoutEffect|useInsertionEffect|useContext|useRef|useReducer|useSyncExternalStore|useTransition|useDeferredValue|useImperativeHandle|useOptimistic|useActionState)\b/;
const CLIENT_PACKAGES = /from ["'](react-aria-components|react-hook-form|@hookform\/resolvers[^"']*|react-dom[^"']*)["']/;
const reactImports = (source) => [...source.matchAll(/import\s*\{([^}]*)\}\s*from ["']react["']/g)].map((m) => m[1]).join(',');
const needsClient = (source) => CLIENT_HOOKS.test(reactImports(source)) || CLIENT_PACKAGES.test(source) || /\bon[A-Z]\w*:\s*(\(|[a-z_$][\w$]*\b(?!:))/.test(source);
const localImports = (m) => [...m.source.matchAll(/(?:^|\n)\s*(?:import|export)\b[^'"]*?from\s*["'](\.{1,2}\/[^"']+)["']/g)].map((x) => resolve(dirname(m.path), x[1]));

test('every built module that needs the client starts with the use client directive', () => {
  const missing = built.filter((m) => needsClient(m.source) && !isClientModule(m.source)).map((m) => m.name);
  assert.deepEqual(missing, [], 'these modules use hooks, context, handlers or client packages without use client');
  for (const name of ['Button', 'Dialog', 'TagGroup', 'TextField']) {
    assert.ok(isClientModule(byPath.get(join(DIST, `components/${name}/index.js`)).source), `${name} stays a client component`);
  }
  for (const name of ['theme/ThemeProvider.js', 'forms/Form.js', 'forms/fields.js', 'internal/form-context.js']) {
    assert.ok(isClientModule(byPath.get(join(DIST, name)).source), `${name} is a client module`);
  }
});

test('the parts the story names, and the barrels, are server components (no use client)', () => {
  for (const name of ['components/Card/index.js', 'components/Tag/index.js', 'components/BannerHeader/index.js', 'index.js', 'components/index.js', 'theme/index.js']) {
    assert.equal(isClientModule(byPath.get(join(DIST, name)).source), false, name);
  }
});

test('nothing a server component reaches loads React Aria, react-hook-form, react-dom or a client-only hook', () => {
  const seen = new Set();
  const walk = (path) => {
    if (seen.has(path)) return;
    seen.add(path);
    const m = byPath.get(path);
    assert.ok(m, `${relative(DIST, path)} is built`);
    if (isClientModule(m.source)) return; // the boundary: a bundler sends this module to the client
    assert.equal(needsClient(m.source), false, `${m.name} runs on the server but needs the client`);
    for (const dep of localImports(m)) walk(dep);
  };
  walk(join(DIST, 'index.js'));
  walk(join(DIST, 'theme/index.js'));
  assert.ok(seen.size > 40, 'the walk covered the package');
});

test('the export reader used by the server loader finds every export of each client module', async () => {
  for (const m of built.filter((x) => isClientModule(x.source))) {
    const real = Object.keys(await import(pathToFileURL(m.path).href)).sort();
    assert.deepEqual(clientExports(m.source).sort(), real, m.name);
  }
});

test('a server component imports the package and renders Card, Tag and BannerHeader under react-server', () => {
  const out = execFileSync(process.execPath, ['--conditions=react-server', '--import', here('./fixtures/rsc/register.mjs'), here('./fixtures/rsc/render.mjs')], { encoding: 'utf8' });
  const { kinds, html, values } = JSON.parse(out);

  for (const name of ['Card', 'Tag', 'BannerHeader', 'GlowCard', 'Lanes', 'StatusCard', 'SlotTree', 'DashboardLayout', 'Breadcrumb', 'EditSurface', 'NextUp', 'FlowMap', 'AppLogo']) assert.equal(kinds[name], 'server', name);
  for (const name of ['Button', 'Dialog', 'TagGroup', 'TextField', 'ThemeProvider', 'AppShell', 'SegmentedToggle', 'IconButton', 'Workspace', 'EditableText']) assert.equal(kinds[name], 'client', name);

  assert.match(html.card, /^<section class="gf-card" aria-labelledby="(«s\d+»)"><h2 id="\1" class="gf-card__title">Weekly numbers<\/h2>/);
  assert.match(html.card, /Seven stories closed\./);
  assert.equal(html.tag, '<span class="gf-badge gf-tag gf-badge--ok">Shipped</span>');
  assert.match(html.banner, /class="gf-card gf-card--glow gf-banner"/);
  assert.match(html.banner, /<h2 id="«s\d+»" class="gf-banner__title">Studio<\/h2>/);
  assert.match(html.lanes, /On track/, 'Lanes reads its tone words on the server');
  assert.match(html.cardWithButton, /<!--client:Button-->Save<!--\/client-->/, 'a server Card can hold a client Button');

  assert.deepEqual(values.renewal, { days: 9, level: 'watch', cancelBy: '2027-01-09' });
  assert.equal(values.summary, '1 of 2 steps done');
  assert.deepEqual(values.reach.sort(), ['a', 'b']);
  assert.equal(values.toneWords.neutral, 'Proposed');
});
