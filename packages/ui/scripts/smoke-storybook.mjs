#!/usr/bin/env node
// Smoke of the built Storybook catalog (GemsForge/ui#12), run in CI by the catalog job after
// `npm run build-storybook`. Every story in storybook-static/index.json is opened in a light and a dark
// browser at desktop (1280) and phone (390) widths and must: show that scheme's page background with no mode
// in the URL, as verify-ui's capture.mjs opens it (GemsForge/ui#162), render without a Storybook error or
// page error, pass its play function (a failed expect is a page error), pass axe (WCAG 2.2 A and AA), not
// scroll sideways at 390px, and show no "Contract states with no story" warning (stories/Matrix.tsx). The
// AllThemes stories render every theme on one page. One story is also opened with the Mode toolbar set
// against the browser's scheme, and the toolbar must win.
// It also presses a real Escape in the Dialog playground and checks focus returns to the opener (play
// functions only simulate), and ticks the Checklist's last step with a real Space: the list folds, focus lands
// on its summary, and Enter opens it again (GemsForge/ui#171).
// The 44px target check stays in scripts/smoke.mjs (#11), whose stories show controls in real layouts.
// Needs `playwright` and `axe-core` resolvable from the current directory: `npm i --no-save playwright axe-core`.
// Usage: node scripts/smoke-storybook.mjs [story-id ...]
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(join(process.cwd(), 'noop.js'));
let chromium, axeSource;
try {
  ({ chromium } = require('playwright'));
  axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
} catch {
  console.error('Install the smoke tools first: npm i --no-save playwright axe-core');
  process.exit(2);
}
const root = fileURLToPath(new URL('../storybook-static/', import.meta.url));
if (!existsSync(join(root, 'index.json'))) {
  console.error('Build the catalog first: npm run build-storybook -w @gemsforge/ui');
  process.exit(2);
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (!file.startsWith(root)) return res.writeHead(403).end();
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

const index = JSON.parse(readFileSync(join(root, 'index.json'), 'utf8'));
const only = process.argv.slice(2);
const ids = Object.values(index.entries)
  .filter((e) => e.type === 'story' && (!only.length || only.includes(e.id)))
  .map((e) => e.id);

// The page background each theme and scheme must show, from the tokens the catalog is built with.
const { themes } = JSON.parse(readFileSync(createRequire(import.meta.url).resolve('@gemsforge/tokens/tokens.json'), 'utf8'));
const background = (theme, mode) => {
  const { bg } = (themes[theme]?.modes[mode] ?? Object.values(themes[theme]?.modes ?? {})[0]) ?? {};
  return bg && `rgb(${[1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16)).join(', ')})`;
};

const browser = await chromium.launch();
const failures = [];
let runs = 0;
for (const id of ids) {
  for (const mode of ['light', 'dark']) {
    for (const width of [1280, 390]) {
      const tag = `${id} ${mode} ${width}px`;
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: mode });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message.split('\n')[0]));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text().split('\n')[0]));
      await page.goto(`${base}/iframe.html?id=${id}&viewMode=story&globals=theme:gemsforge`);
      // Wait for the render and its play function. The preview's render phase is internal to Storybook, so
      // if it is ever missing, fall back to the root having content (play failures then may be missed).
      await page
        .waitForFunction(
          () => {
            if (document.body.classList.contains('sb-show-errordisplay')) return true;
            const phase = window.__STORYBOOK_PREVIEW__?.currentRender?.phase;
            if (phase) return ['finished', 'completed', 'errored', 'aborted'].includes(phase);
            return document.querySelector('#storybook-root')?.childElementCount > 0;
          },
          null,
          { timeout: 20000 },
        )
        .catch(() => errors.push('never finished rendering'));
      await page.evaluate(() =>
        Promise.all(document.getAnimations().filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime)).map((a) => a.finished.catch(() => {}))),
      );
      const state = await page.evaluate(() => ({
        error: document.body.classList.contains('sb-show-errordisplay') ? document.querySelector('#error-message')?.textContent : null,
        background: getComputedStyle(document.body).backgroundColor,
        theme: document.documentElement.dataset.theme,
        overflow: document.documentElement.scrollWidth > window.innerWidth,
        gaps: document.body.innerText.match(/Contract states with no story: .*/)?.[0] ?? null,
      }));
      if (state.gaps) failures.push(`${tag}: ${state.gaps}`);
      if (state.error) failures.push(`${tag}: story error: ${state.error}`);
      // Some stories pin their own theme (the wireframes and the Dev Wiki screens), so ask the page which it has.
      const expected = background(state.theme, mode);
      if (state.background !== expected) failures.push(`${tag}: does not render ${mode} (page background ${state.background}, expected ${expected} for ${state.theme})`);
      if (width === 390 && state.overflow) failures.push(`${tag}: scrolls sideways`);
      for (const e of errors) failures.push(`${tag}: ${e.replace(/\x1b\[[0-9;]*m/g, '')}`);
      await page.addScriptTag({ content: axeSource });
      const result = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }));
      for (const v of result.violations) failures.push(`${tag}: axe ${v.id} (${v.impact}) on ${v.nodes.length} node(s), first ${v.nodes[0].target}`);
      if (id === 'components-dialog--playground') {
        const opener = page.locator('#storybook-root button').first();
        await opener.click();
        await page.locator('[role="dialog"]').waitFor();
        await page.keyboard.press('Escape');
        const back = await page
          .waitForFunction(() => !document.querySelector('[role="dialog"]') && document.activeElement === document.querySelector('#storybook-root button'), null, { timeout: 3000 })
          .then(() => true, () => false);
        if (!back) failures.push(`${tag}: Escape did not close the dialog and return focus to its opener`);
      }
      if (id === 'components-checklist--interactive') {
        const onSummary = (open) =>
          page
            .waitForFunction(
              (want) => document.activeElement?.matches('.gf-checklist__summary') && document.activeElement.parentElement.open === want,
              open,
              { timeout: 3000 },
            )
            .then(() => true, () => false);
        await page.locator('.gf-checklist input[type="checkbox"]').last().focus();
        await page.keyboard.press('Space');
        if (!(await onSummary(false))) failures.push(`${tag}: ticking the last step did not fold the list and move focus to its summary`);
        await page.keyboard.press('Enter');
        if (!(await onSummary(true))) failures.push(`${tag}: Enter on the summary did not open the folded list`);
      }
      runs++;
      await page.close();
    }
  }
}
// The Mode toolbar (the mode global) overrides the browser's scheme.
for (const [mode, colorScheme] of [['light', 'dark'], ['dark', 'light']]) {
  const page = await browser.newPage({ colorScheme });
  await page.goto(`${base}/iframe.html?id=${ids[0]}&viewMode=story&globals=theme:gemsforge;mode:${mode}`);
  const applied = await page
    .waitForFunction((want) => getComputedStyle(document.body).backgroundColor === want, background('gemsforge', mode), { timeout: 20000 })
    .then(() => true, () => false);
  if (!applied) failures.push(`${ids[0]}: the ${mode} toolbar mode does not override a ${colorScheme} browser`);
  await page.close();
}
await browser.close();
server.close();
console.log(`${ids.length} stories, ${runs} runs`);
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('Storybook smoke passed');
