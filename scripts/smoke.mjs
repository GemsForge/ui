#!/usr/bin/env node
// Visual smoke check of the catalog: every theme and mode at desktop (1280) and phone (390) widths.
// Screenshots, axe (serious and critical), horizontal overflow, page errors, and a keyboard check
// that the first Tab lands on the skip link with a visible focus ring.
// Needs `playwright` and `axe-core` resolvable from the current directory (they are not package
// dependencies): `npm i --no-save playwright axe-core`.
// Usage: node scripts/smoke.mjs [out-dir]   (default: .smoke/)
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = process.argv[2] ?? join(root, '.smoke');
const require = createRequire(join(process.cwd(), 'noop.js'));
let chromium, axeSource;
try {
  ({ chromium } = require('playwright'));
  axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
} catch {
  console.error('Install the smoke tools first: npm i --no-save playwright axe-core');
  process.exit(2);
}

const types = { '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.md': 'text/plain' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try {
    const body = readFileSync(join(root, path));
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0);
const base = `http://localhost:${server.address().port}/catalog/index.html`;

const themes = JSON.parse(readFileSync(join(root, 'dist/tokens.json'), 'utf8')).themes;
const viewports = [['desktop', 1280, 800], ['phone', 390, 844]];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const report = [];
for (const [theme, def] of Object.entries(themes)) {
  for (const mode of Object.keys(def.modes)) {
    for (const [vp, width, height] of viewports) {
      const page = await browser.newPage({ viewport: { width, height }, colorScheme: mode });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(`${base}?theme=${theme}&mode=${mode}`, { waitUntil: 'networkidle' });
      const slug = `${theme}-${mode}-${vp}`;
      await page.screenshot({ path: join(out, `${slug}.png`), fullPage: true });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      await page.keyboard.press('Tab');
      const focus = await page.evaluate(() => {
        const el = document.activeElement;
        const s = getComputedStyle(el);
        return { className: el.className, outline: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2, top: el.getBoundingClientRect().top };
      });
      const focusOk = focus.className === 'gf-skip' && focus.outline && focus.top >= 0;
      await page.addScriptTag({ content: axeSource });
      const violations = await page.evaluate(async () =>
        (await window.axe.run(document, { resultTypes: ['violations'] })).violations
          .filter((v) => ['serious', 'critical'].includes(v.impact))
          .map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(' ')).slice(0, 5) })));
      report.push({ theme, mode, viewport: vp, overflow, focusOk, errors, violations });
      await page.close();
    }
  }
}
await browser.close();
server.close();
writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
for (const r of report)
  console.log(`${r.theme} ${r.mode} ${r.viewport}: overflow ${r.overflow}px, skip-link focus ${r.focusOk ? 'ok' : 'FAIL'}, ` +
    `${r.violations.length} serious/critical axe rules${r.violations.length ? ' ' + JSON.stringify(r.violations) : ''}, ${r.errors.length} page errors`);
process.exit(report.some((r) => r.violations.length || r.errors.length || r.overflow > 0 || !r.focusOk) ? 1 : 0);
