// Brand exports (GemsForge/ui#13): the same colours and type as the apps, for design and video tools.
// Called by build.mjs with the resolved tokens (the dist/tokens.json object); writes dist/brand/:
//   colors.csv, colors.md      hex and RGB sheet (CapCut and any tool that takes hex or RGB)
//   canva.txt                  Canva Brand Kit palettes, one hex per line
//   office/<Skin>.xml          Office theme colours (clrScheme) for PowerPoint, Word, Excel; Google Slides
//                              theme editor slots use the same mapping (README.md)
//   apple/gemsforge-colors.js  makes macOS colour lists (.clr) for Keynote and Pages (run on a Mac)
//   brand-sheet.html           colour skins, gem hues and type on one page (logo: to do); self-contained,
//                              with the token CSS inlined, so it opens from disk or an email
//   README.md                  how to load each export
// Only the brand and client skins are exported; the wireframe skin is for prototypes, not graphics.
import { contrast, parseHex } from './color.mjs';

/** Colour roles shown for each skin: the ones graphics need (backgrounds, text, accent, status). */
const ROLES = ['bg', 'surface', 'surface-2', 'line', 'ink', 'heading', 'muted', 'accent', 'accent-hover', 'on-accent', 'tint', 'dark', 'on-dark', 'danger', 'ok', 'warn', 'info'];
/** Canva palettes keep to the core roles so a brand kit stays short. */
const CANVA_ROLES = ['bg', 'surface', 'ink', 'muted', 'accent', 'on-accent', 'tint', 'dark'];
const BRAND_NAMES = { forest: 'Forest', 'green-black': 'Green-black', 'off-white': 'Off-white' };
const ROLE_USE = {
  bg: 'page background',
  surface: 'cards, panels',
  'surface-2': 'raised or alternate surface',
  line: 'dividers',
  ink: 'body text',
  heading: 'headings',
  muted: 'secondary text',
  accent: 'buttons, links, highlights',
  'accent-hover': 'accent, pressed or hovered',
  'on-accent': 'text on accent',
  tint: 'soft accent background',
  dark: 'dark bands, footers',
  'on-dark': 'text on dark',
  danger: 'errors only',
  ok: 'success only',
  warn: 'warnings only',
  info: 'information only',
};

const upper = (hex) => hex.replace('#', '').toUpperCase();
const rgb = (hex) => parseHex(hex).slice(0, 3);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Brand and client skins, one per theme and mode: { id, name, theme, mode, colors }. */
export function skins(json) {
  const out = [];
  for (const [theme, t] of Object.entries(json.themes)) {
    if (t.kind === 'wireframe') continue;
    for (const [mode, colors] of Object.entries(t.modes)) {
      const name = mode === 'light' ? t.label : `${t.label} ${mode[0].toUpperCase()}${mode.slice(1)}`;
      out.push({ id: `${theme}-${mode}`, name, theme, mode, kind: t.kind, colors });
    }
  }
  return out;
}

/** The decorative gem hues (scales.prism), without the description. */
const gems = (json) => Object.entries(json.scales.prism).filter(([k]) => !k.startsWith('$'));

/**
 * The 12 Office and Google Slides theme slots for a skin.
 * Accents 3 to 6 are the gem hues: for chart series and thin decoration only, never behind text or for status.
 */
export function themeSlots(skin, json) {
  const c = skin.colors;
  const g = Object.fromEntries(gems(json));
  const dark = skin.mode === 'dark';
  return [
    ['dk1', 'Dark 1 (text)', dark ? c.bg : c.ink],
    ['lt1', 'Light 1 (background)', dark ? c.ink : c.surface],
    ['dk2', 'Dark 2', dark ? c.surface : c.dark],
    ['lt2', 'Light 2', dark ? c.heading : c.bg],
    ['accent1', 'Accent 1', c.accent],
    ['accent2', 'Accent 2', dark ? c.tint : c.dark],
    ['accent3', 'Accent 3 (gem: tide)', g.tide],
    ['accent4', 'Accent 4 (gem: leaf)', g.leaf],
    ['accent5', 'Accent 5 (gem: orchid)', g.orchid],
    ['accent6', 'Accent 6 (gem: sun)', g.sun],
    ['hlink', 'Hyperlink', c['accent-text'] ?? c.accent],
    ['folHlink', 'Followed hyperlink', c.muted],
  ];
}

function officeXml(skin, json) {
  const slots = themeSlots(skin, json)
    .map(([tag, , hex]) => `<a:${tag}><a:srgbClr val="${upper(hex)}"/></a:${tag}>`)
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<a:clrScheme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="${esc(skin.name)}">${slots}</a:clrScheme>\n`;
}

/** Every exported colour as rows: [group, name, token, hex, use]. */
export function colorRows(json) {
  const rows = [];
  for (const [k, hex] of Object.entries(json.brand)) rows.push(['GemsForge brand', BRAND_NAMES[k] ?? k, `brand.${k}`, hex, 'brand kit (layer 1)']);
  for (const [k, hex] of gems(json)) rows.push(['Gem hues', k[0].toUpperCase() + k.slice(1), `prism.${k}`, hex, 'decoration and charts only; never behind text or for status']);
  for (const s of skins(json)) for (const role of ROLES) if (s.colors[role]) rows.push([s.name, role, `--${role}`, s.colors[role], ROLE_USE[role]]);
  return rows;
}

function csv(json) {
  const cell = (v) => (/[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = [['group', 'name', 'token', 'hex', 'r', 'g', 'b', 'use'].join(',')];
  for (const [group, name, token, hex, use] of colorRows(json)) lines.push([group, name, token, hex.toUpperCase(), ...rgb(hex), use].map((v) => cell(String(v))).join(','));
  return lines.join('\n') + '\n';
}

function colorsMd(json) {
  let md = '<!-- Generated by @gemsforge/tokens (GemsForge/ui). Do not edit: change tokens/*.json and run npm run build. -->\n# GemsForge colours: hex and RGB\n\nFor CapCut and any tool that takes a hex code or RGB values. Use the colours of one skin together.\n';
  let group = null;
  for (const [g, name, token, hex, use] of colorRows(json)) {
    if (g !== group) {
      group = g;
      md += `\n## ${g}\n\n| Name | Token | Hex | RGB | Use |\n|---|---|---|---|---|\n`;
    }
    md += `| ${name} | \`${token}\` | \`${hex.toUpperCase()}\` | ${rgb(hex).join(', ')} | ${use} |\n`;
  }
  return md;
}

function canva(json) {
  let out = '# GemsForge palettes for the Canva Brand Kit. Generated by @gemsforge/tokens; do not edit.\n# Brand Kit > Colours > Add new palette: name it as below, then add each hex code with +.\n';
  out += `\nGemsForge brand\n${Object.values(json.brand).map((h) => h.toUpperCase()).join('\n')}\n`;
  out += `\nGem hues (decoration only, never behind text)\n${gems(json).map(([, h]) => h.toUpperCase()).join('\n')}\n`;
  for (const s of skins(json)) out += `\n${s.name}\n${CANVA_ROLES.map((r) => s.colors[r].toUpperCase()).join('\n')}\n`;
  return out;
}

function appleScript(json) {
  const lists = [
    ['GemsForge brand', Object.entries(json.brand).map(([k, h]) => [BRAND_NAMES[k] ?? k, h])],
    ['GemsForge gem hues', gems(json).map(([k, h]) => [k, h])],
    ...skins(json).map((s) => [`${s.name} skin`, ROLES.filter((r) => s.colors[r]).map((r) => [r, s.colors[r]])]),
  ].map(([name, colors]) => [name, colors.map(([k, h]) => [k, ...rgb(h).map((c) => Number((c / 255).toFixed(4)))])]);
  return `// Generated by @gemsforge/tokens (GemsForge/ui). Do not edit: change tokens/*.json and run npm run build.
// Makes macOS colour lists for Keynote, Pages and any app with the system Colours window.
// Run on a Mac:  osascript -l JavaScript gemsforge-colors.js
// Then in Keynote or Pages: Format > Fill > Colour > colour wheel > Colour Palettes tab > choose a GemsForge list.
ObjC.import('AppKit');
const LISTS = ${JSON.stringify(lists)};
const dir = $.NSHomeDirectory().js + '/Library/Colors';
$.NSFileManager.defaultManager.createDirectoryAtPathWithIntermediateDirectoriesAttributesError(dir, true, $(), $());
for (const [name, colors] of LISTS) {
  const list = $.NSColorList.alloc.initWithName(name);
  colors.forEach(([key, r, g, b], i) => list.insertColorKeyAtIndex($.NSColor.colorWithSRGBRedGreenBlueAlpha(r, g, b, 1), key, i));
  const ok = list.writeToURLError($.NSURL.fileURLWithPath(dir + '/' + name + '.clr'), $());
  console.log((ok ? 'Wrote ' : 'Could not write ') + dir + '/' + name + '.clr');
}
`;
}

function readme(json) {
  const slides = skins(json)
    .map((s) => `### ${s.name}\n\n| Slot | Hex |\n|---|---|\n${themeSlots(s, json).map(([, label, hex]) => `| ${label} | \`${hex.toUpperCase()}\` |`).join('\n')}\n`)
    .join('\n');
  return `<!-- Generated by @gemsforge/tokens (GemsForge/ui). Do not edit: change tokens/*.json and run npm run build. -->
# GemsForge brand exports

The same colours and type as the apps, generated from the tokens, so graphics, slides, videos and banners match the products. Open [brand-sheet.html](brand-sheet.html) to see them together.

Skins: ${skins(json).map((s) => s.name).join(', ')}. Use one skin's colours together. The gem hues are for decoration and chart series only: never behind text, and never to mean success, warning or error.

| Tool | File | How |
|---|---|---|
| Canva | [canva.txt](canva.txt) | Brand Kit > Colours > Add new palette. Name it as in the file, then add each hex code with +. |
| Google Slides | the tables below | Slide > Edit theme > Colours. Choose each slot from the drop-down and type its hex code. |
| Keynote, Pages | [apple/gemsforge-colors.js](apple/gemsforge-colors.js) | On a Mac run \`osascript -l JavaScript gemsforge-colors.js\`. It writes the colour lists to ~/Library/Colors. Then open the colour wheel > Colour Palettes. |
| PowerPoint, Word, Excel | [office/](office) | Copy the XML files into the Theme Colors folder, then choose them under Design > Variants > Colours. Windows: \`%APPDATA%\\Microsoft\\Templates\\Document Themes\\Theme Colors\`. Mac: \`~/Library/Group Containers/UBF8T346G9.Office/User Content/Themes/Theme Colors\`. |
| CapCut, anything else | [colors.md](colors.md), [colors.csv](colors.csv) | Type the hex code (or the RGB values) into the tool's colour picker. |

Type: ${json.scales.font.sans.split(',')[0].replace(/'/g, '')} for everything. Fallbacks in order: ${json.scales.font.sans}. Weights: ${json.scales.fw.body} body, ${json.scales.fw.title} titles, ${json.scales.fw.strong} strong.

**To do (brand owner):**
- A vector GemsForge logo, and the logo-usage rules on the brand sheet.
- Reconciling the GemHues palette with these tokens, including Olive Grove \`#5C5E0D\` (not \`#5CED0D\`). GemHues isn't in the tokens yet.

## Google Slides and Office theme slots

Accents 3 to 6 are the gem hues, for chart series.

${slides}`;
}

function sheet(json, css) {
  const fonts = json.scales.font;
  const swatch = (role, hex, on) =>
    `<li class="sw"><span class="chip" style="background:${hex};color:${on}">Aa</span><span><b>${esc(role)}</b><br><code>${hex.toUpperCase()}</code> <small>${rgb(hex).join(', ')}</small></span></li>`;
  const skinCards = skins(json)
    .map((s) => {
      const c = s.colors;
      const pairs = [
        ['ink on bg', c.ink, c.bg],
        ['on-accent on accent', c['on-accent'], c.accent],
        ['on-dark on dark', c['on-dark'], c.dark],
      ];
      return `<section class="skin" data-theme="${s.theme}" data-mode="${s.mode}" aria-labelledby="skin-${s.id}">
  <h3 id="skin-${s.id}">${esc(s.name)}</h3>
  <div class="hero"><p class="kicker">GemsForge</p><p class="big">Refining complexity</p><a href="#skins" class="btn">Accent button</a></div>
  <ul class="swatches">${ROLES.filter((r) => c[r]).map((r) => swatch(r, c[r], contrast(c.ink, c[r]) >= 4.5 ? c.ink : contrast(c['on-dark'], c[r]) >= 4.5 ? c['on-dark'] : c.bg)).join('')}</ul>
  <p class="pairs">${pairs.map(([n, fg, bg]) => `${n}: ${contrast(fg, bg).toFixed(1)}:1`).join(' · ')}</p>
</section>`;
    })
    .join('\n');
  const gemList = gems(json)
    .map(([k, hex]) => swatch(k, hex, contrast('#000000', hex) > contrast('#ffffff', hex) ? '#000000' : '#ffffff'))
    .join('');
  const brandList = Object.entries(json.brand)
    .map(([k, hex]) => swatch(BRAND_NAMES[k] ?? k, hex, contrast('#000000', hex) > contrast('#ffffff', hex) ? '#000000' : '#ffffff'))
    .join('');
  const sizes = ['h1', 'h2', 'h3', 'lead', 'body', 'small', 'caption']
    .map((k) => `<tr><th scope="row">${k}</th><td><span style="font-size:var(--fs-${k});font-weight:${['h1', 'h2', 'h3'].includes(k) ? 'var(--fw-title)' : 'var(--fw-body)'};line-height:var(--lh-title)">Forge it clear</span></td><td><code>${esc(json.scales.fs[k]).replace(/, /g, ',<wbr> ')}</code></td></tr>`)
    .join('');
  return `<!doctype html>
<!-- Generated by @gemsforge/tokens (GemsForge/ui). Do not edit: change tokens/*.json and run npm run build. -->
<html lang="en" data-theme="gemsforge" data-mode="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>GemsForge brand sheet</title>
<style>
${css}</style>
<style>
  body { margin: 0; background: var(--bg); color: var(--ink); font-family: var(--font-sans); font-size: var(--fs-body); line-height: var(--lh-body); }
  main { max-width: var(--layout-wrap); margin: 0 auto; padding: var(--space-8) var(--space-5); }
  h1, h2, h3 { color: var(--heading); line-height: var(--lh-title); font-weight: var(--fw-title); }
  h1 { font-size: var(--fs-h1); letter-spacing: var(--tracking-display); margin: 0 0 var(--space-3); }
  h2 { font-size: var(--fs-h2); margin: var(--space-9) 0 var(--space-3); }
  h3 { font-size: var(--fs-h3); margin: 0 0 var(--space-4); }
  .lead { font-size: var(--fs-lead); color: var(--muted); max-width: 60ch; }
  .todo { border: 2px dashed var(--line-strong); border-radius: var(--r-card); padding: var(--space-5); background: var(--surface); }
  .todo strong { color: var(--warn); }
  .grid { display: grid; gap: var(--space-5); grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); }
  .skin { background: var(--bg); color: var(--ink); border: 1px solid var(--line); border-radius: var(--r-panel); padding: var(--space-5); }
  .hero { background: var(--dark); color: var(--on-dark); border-radius: var(--r-card); padding: var(--space-5); margin-bottom: var(--space-4); }
  .kicker { margin: 0; text-transform: uppercase; letter-spacing: var(--tracking-kicker); font-size: var(--fs-meta); color: var(--on-dark-muted); }
  .big { margin: var(--space-1) 0 var(--space-4); font-size: 28px; font-weight: var(--fw-title); line-height: var(--lh-title); }
  .btn { display: inline-flex; align-items: center; min-height: var(--target-min); padding: 0 var(--space-5); border-radius: var(--r-ctl); background: var(--accent); color: var(--on-accent); font-weight: var(--fw-title); text-decoration: none; }
  .btn:focus-visible { outline: 3px solid var(--focus-on-dark); outline-offset: 2px; }
  .swatches { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-3); grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
  .sw { display: flex; gap: var(--space-3); align-items: center; font-size: var(--fs-caption); line-height: 1.35; }
  .chip { flex: none; width: 44px; height: 44px; border-radius: var(--r-ctl); display: grid; place-items: center; font-weight: var(--fw-strong); box-shadow: inset 0 0 0 1px var(--line); }
  .sw small { color: var(--muted); }
  .pairs { margin: var(--space-4) 0 0; font-size: var(--fs-caption); color: var(--muted); }
  table { border-collapse: collapse; width: 100%; }
  th, td { text-align: left; padding: var(--space-3); border-bottom: 1px solid var(--line); vertical-align: baseline; }
  td:last-child { min-width: 9ch; }
  code { font-family: var(--font-mono); font-size: 0.9em; }
  a { color: var(--accent-text); }
</style>
</head>
<body>
<main>
<h1>GemsForge brand sheet</h1>
<p class="lead">Colour skins, gem hues and type, generated from <code>@gemsforge/tokens</code>: the same values the apps use. Exports for Canva, Google Slides, Keynote, Pages, Office and CapCut are listed in <a href="README.md">README.md</a>.</p>

<h2 id="logo">Logo</h2>
<div class="todo"><p><strong>To do:</strong> a vector GemsForge logo, with its clear space, minimum size, the backgrounds it may sit on and the versions that are not allowed. This section is filled in when the logo exists.</p></div>

<h2 id="brand">Brand kit</h2>
<p>The three layer-1 colours. Themes use them and never redefine them.</p>
<ul class="swatches">${brandList}</ul>

<h2 id="skins">Colour skins</h2>
<p>Each skin is a set of colours used together. Ratios are WCAG contrast; body text needs 4.5:1.</p>
<div class="grid">
${skinCards}
</div>

<h2 id="gems">Gem hues</h2>
<p>For the prism mark, thin accents and chart series only. Never behind text, and never to mean success, warning or error.</p>
<ul class="swatches">${gemList}</ul>
<div class="todo"><p><strong>To do:</strong> reconcile the GemHues palette with these tokens, including Olive Grove <code>#5C5E0D</code> (not <code>#5CED0D</code>).</p></div>

<h2 id="type">Type</h2>
<p><b>${esc(fonts.sans.split(',')[0].replace(/'/g, ''))}</b> for everything, headings included. If it is missing, use the next font in this list: <code>${esc(fonts.sans)}</code>. Code: <code>${esc(fonts.mono)}</code>.</p>
<p>Weights: ${json.scales.fw.body} for body text, ${json.scales.fw.title} for titles and buttons, ${json.scales.fw.strong} for emphasis. Line height ${json.scales.lh.body} for body, ${json.scales.lh.title} for titles.</p>
<table>
<caption class="lead" style="text-align:left">Type scale (the heading sizes shrink on small screens)</caption>
<thead><tr><th scope="col">Role</th><th scope="col">Sample</th><th scope="col">Size</th></tr></thead>
<tbody>${sizes}</tbody>
</table>
</main>
</body>
</html>
`;
}

/** The files to write, keyed by path relative to the package root. */
export function brandFiles(json, css) {
  const files = {
    'dist/brand/README.md': readme(json),
    'dist/brand/colors.csv': csv(json),
    'dist/brand/colors.md': colorsMd(json),
    'dist/brand/canva.txt': canva(json),
    'dist/brand/apple/gemsforge-colors.js': appleScript(json),
    'dist/brand/brand-sheet.html': sheet(json, css),
  };
  for (const s of skins(json)) files[`dist/brand/office/${s.name}.xml`] = officeXml(s, json);
  return files;
}
