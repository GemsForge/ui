#!/usr/bin/env node
// Accessibility smoke of the @gemsforge/ui catalog stories (GemsForge/ui#11), run in CI by the
// accessibility job. Each story is rendered to static HTML and checked in every theme and mode at
// desktop (1280) and phone (390) widths: axe (WCAG 2.2 A and AA), targets of 36px at 1280 and 44px at 390, horizontal overflow,
// and the skip link being the first Tab stop on whole pages. Exits 1 on any failure.
// Needs the built package (npm run build) and `playwright` and `axe-core` resolvable from the current
// directory (not package dependencies): `npm i --no-save playwright axe-core`.
// Usage: node scripts/smoke.mjs [story-name ...]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { stories } from '../catalog/stories.mjs';

const require = createRequire(join(process.cwd(), 'noop.js'));
let chromium, axeSource;
try {
  ({ chromium } = require('playwright'));
  axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
} catch {
  console.error('Install the smoke tools first: npm i --no-save playwright axe-core');
  process.exit(2);
}
const own = createRequire(import.meta.url);
const tokensCss = readFileSync(own.resolve('@gemsforge/tokens/tokens.css'), 'utf8');
const componentsCss = readFileSync(own.resolve('@gemsforge/tokens/components.css'), 'utf8');
const tokens = JSON.parse(readFileSync(own.resolve('@gemsforge/tokens/tokens.json'), 'utf8'));
const pairs = Object.entries(tokens.themes).flatMap(([theme, t]) => Object.keys(t.modes).map((mode) => [theme, mode]));
const only = process.argv.slice(2);
const selected = only.length ? stories.filter((s) => only.includes(s.name)) : stories;

const html = (story, theme, mode) => `<!doctype html><html lang="en" data-theme="${theme}" data-mode="${mode}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${story.name}</title><style>${tokensCss}</style><style>${componentsCss}</style></head>
<body style="margin:0">${renderToStaticMarkup(story.render())}
<script>document.querySelectorAll('dialog').forEach((d) => { if (!d.open) d.show(); });</script></body></html>`;

const browser = await chromium.launch();
const failures = [];
let runs = 0;
for (const story of selected) {
  for (const [theme, mode] of pairs) {
    for (const width of [1280, 390]) {
      const tag = `${story.name} ${theme}/${mode} ${width}px`;
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setContent(html(story, theme, mode));
      // Let entrance animations (the dialog fade) finish, so contrast is measured on the final colours.
      // Infinite ones (the loading spinner) never finish, so only finite animations are awaited.
      await page.evaluate(() =>
        Promise.all(document.getAnimations().filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime)).map((a) => a.finished.catch(() => {}))),
      );
      await page.addScriptTag({ content: axeSource });
      const result = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }));
      for (const v of result.violations) failures.push(`${tag}: axe ${v.id} (${v.impact}) on ${v.nodes.length} node(s), first ${v.nodes[0].target}`);
      const min = width < 600 ? 44 : 36; // --target-min: touch-sized below --bp-sm (#289)
      const small = await page.evaluate((min) =>
        [...document.querySelectorAll('button, input:not([type="checkbox"]):not([type="radio"]), select, textarea, a[href]')]
          .filter((el) => el.offsetParent !== null && !el.classList.contains('gf-skip') && !el.closest('p, li:not(.gf-nav li)'))
          .map((el) => {
            const r = el.getBoundingClientRect();
            let height = r.height;
            // The TagGroup remove button draws its hit area with ::after (components.css .gf-tag__remove).
            if (el.classList.contains('gf-tag__remove')) height = Math.max(height, parseFloat(getComputedStyle(el, '::after').minHeight) || 0);
            // So does a segmented control button, past its own box (.gf-segmented button::after).
            if (el.matches('.gf-segmented button')) height = Math.max(height, parseFloat(getComputedStyle(el, '::after').height) || 0);
            return { el: el.textContent.trim().slice(0, 24) || el.getAttribute('aria-label'), height: Math.round(height) };
          })
          .filter((x) => x.height < min),
        min,
      );
      if (small.length) failures.push(`${tag}: targets under ${min}px ${JSON.stringify(small)}`);
      if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) failures.push(`${tag}: scrolls sideways`);
      if (await page.$('.gf-skip')) {
        await page.keyboard.press('Tab');
        if (!(await page.evaluate(() => document.activeElement?.classList.contains('gf-skip')))) failures.push(`${tag}: the first Tab stop is not the skip link`);
      }
      if (errors.length) failures.push(`${tag}: page errors ${errors.join('; ')}`);
      runs++;
      await page.close();
    }
  }
  console.log(`${story.name}: checked in ${pairs.length} theme/mode pairs at 1280px and 390px`);
}
await browser.close();
console.log(`${runs} runs, ${failures.length} failure(s)`);
for (const f of failures) console.error(`  ${f}`);
process.exit(failures.length ? 1 : 0);
