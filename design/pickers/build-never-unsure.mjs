// Generates design/picker-never-unsure.html for GemsForge/ui#183: the six never-list items the owner marked Unsure in round 1 (#29).
// Usage (from the repo root): node design/pickers/build-never-unsure.mjs
// Embeds a snapshot of the GemsForge theme from packages/tokens/dist/tokens.css; re-run after a token change.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const tokensCss = readFileSync(join(root, 'packages', 'tokens', 'dist', 'tokens.css'), 'utf8');
const cut = tokensCss.indexOf('\n/* ', tokensCss.indexOf('[data-theme="gemsforge"][data-mode="dark"]'));
if (cut < 0) throw new Error('GemsForge theme block not found in tokens.css');
const tokens = tokensCss.slice(0, cut);
const snapshot = new Date().toISOString().slice(0, 10);

// Each item: what it looks like when allowed ("with") and the alternative if it is a Never item ("without").
// The "with" samples deliberately break the rule; raw colours in N10 show the banned look and are not a token use.
const mark = '<span class="mark" aria-hidden="true"></span>';
const items = [
  ['N2', 'Same-size grids where nothing leads',
    'Every block on the screen gets the same size and weight.',
    `<div class="grid3">${['Entries', 'Clients', 'Invoices', 'Reports', 'Tasks', 'Notes'].map((t) => `<div class="card"><b>${t}</b><p class="muted">12 items</p></div>`).join('')}</div>`,
    `<div class="lead"><div class="card glow">${mark}<b>Entries</b><p>12 need review today</p><span class="sbtn">Review entries</span></div><div class="rail"><div class="card"><b>Clients</b><p class="muted">34</p></div><div class="card"><b>Invoices</b><p class="muted">8 due</p></div></div></div>`],
  ['N4', 'A marketing landing page inside an app',
    'A signed-in screen opens with a hero, slogan and feature cards instead of the work.',
    `<div class="hero"><h3 class="display">Work smarter, not harder</h3><p class="muted">Everything you need, all in one place.</p><span class="sbtn">Get started</span></div><div class="grid3"><div class="card">Fast</div><div class="card">Secure</div><div class="card">Simple</div></div>`,
    `<h3 class="display">Entries</h3><p class="muted">3 need review</p><table><tr><td><code>E-1042</code></td><td>Site visit notes</td><td><span class="tag">Draft</span></td></tr><tr><td><code>E-1041</code></td><td>Invoice check</td><td><span class="tag">Ready</span></td></tr></table>`],
  ['N9', 'Prism hues as text, fills or status',
    'The gem colours (orchid, tide, leaf, sun, rose) used for words, backgrounds or status badges.',
    `<h3 style="color:var(--prism-orchid)">Entries</h3><p><span class="pill" style="background:var(--prism-sun);color:var(--brand-green-black)">Pending</span> <span class="pill" style="background:var(--prism-leaf)">Done</span> <span class="pill" style="background:var(--prism-rose);color:var(--brand-green-black)">Late</span></p><div class="card" style="background:var(--prism-tide);color:#fff">Tide-filled card</div>`,
    `<h3>${mark} Entries</h3><p><span class="tag st-warn">Pending</span> <span class="tag st-ok">Done</span> <span class="tag st-danger">Late</span></p><div class="card">Plain card; prism only in the mark</div>`],
  ['N10', 'Purple/blue gradients, glassmorphism, neon glows',
    'Trend-style decoration: colour gradients, frosted glass panels, glowing edges.',
    `<div class="raw-grad"><div class="glass"><b>Glass card</b><p>Frosted and glowing.</p></div></div>`,
    `<div class="card glow">${mark}<b>Leading card</b><p>The decided soft forest glow (S4), on a solid surface.</p></div>`],
  ['N12', 'Title Case Headings and exclamation marks',
    'Headings and buttons in Title Case, excited punctuation.',
    `<h3>Your Recent Entries Are Ready!</h3><p>Great Job! You Saved 3 Entries Today!</p><span class="sbtn">Review All Entries!</span>`,
    `<h3>Your recent entries are ready</h3><p>You saved 3 entries today.</p><span class="sbtn">Review entries</span>`],
  ['N13', 'Bubbly or rounded display fonts',
    'Soft, rounded or playful typefaces for big titles.',
    `<h3 class="bubbly">Entries this week</h3><p class="muted">A rounded display face (Comfortaa-like, via system rounded fonts).</p>`,
    `<h3 class="display">Entries this week</h3><p class="muted">Georgia, the decided display font.</p>`],
];

const sample = (body, mode) => `<figure class="panel" data-theme="gemsforge" data-mode="${mode}"><figcaption class="mode">${mode}</figcaption><div class="s">${body}</div></figure>`;
const block = ([id, name, desc, withIt, without]) => `
<section class="opt" id="${id}" aria-labelledby="${id}-h">
  <h2 id="${id}-h"><span class="code">${id}</span>${name}</h2>
  <p class="note">${desc}</p>
  <div class="cols">
    <div><h3 class="side">A · Allowed (Fine): this can appear</h3><div class="pair">${sample(withIt, 'light')}${sample(withIt, 'dark')}</div></div>
    <div><h3 class="side">B · Never: screens look like this instead</h3><div class="pair">${sample(without, 'light')}${sample(without, 'dark')}</div></div>
  </div>
</section>`;

const css = `
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:var(--fs-body)/var(--lh-body) var(--font-sans)}
.wrap{max-width:var(--layout-wrap);margin:0 auto;padding:var(--space-7) var(--space-4) var(--space-9)}
h1,h2,h3{color:var(--heading);line-height:var(--lh-title);margin:0}
.intro h1{font-family:var(--font-serif);font-size:clamp(28px,4vw,40px)}
.intro p{max-width:var(--layout-measure);color:var(--muted);margin:var(--space-3) 0 0}
.opt{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-panel);padding:var(--space-5);margin-top:var(--space-7)}
.opt h2{font-size:var(--fs-h3)}
.code{font-family:var(--font-mono);font-weight:600;color:var(--accent-text);margin-right:var(--space-2)}
.note{color:var(--muted);margin:var(--space-2) 0 0;max-width:var(--layout-measure)}
.cols{display:grid;gap:var(--space-5);margin-top:var(--space-4)}
.side{font-size:var(--fs-small);font-weight:700}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:var(--space-3);margin-top:var(--space-2)}
@media (max-width:900px){.pair{grid-template-columns:1fr}}
.panel{margin:0;border-radius:var(--r-card);overflow:hidden;border:1px solid var(--line);background:var(--bg);color:var(--ink)}
.panel>.mode{display:block;font:600 var(--fs-meta)/1 var(--font-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted);padding:var(--space-2) var(--space-3);border-bottom:1px solid var(--line)}
.mark{display:inline-block;width:14px;height:18px;vertical-align:-2px;margin-right:6px;clip-path:polygon(50% 0,100% 38%,82% 100%,18% 100%,0 38%);background:conic-gradient(from 200deg,var(--prism-orchid),var(--prism-tide),var(--prism-leaf),var(--prism-sun),var(--prism-rose),var(--prism-orchid))}
.s{padding:var(--space-4);font-size:var(--fs-small)}
.s h3{font-size:var(--fs-h3);font-weight:700}
.s h3.display{font-family:var(--font-serif)}
.s h3.bubbly{font-family:'Comfortaa','Varela Round','Arial Rounded MT Bold',ui-rounded,'SF Pro Rounded',system-ui,sans-serif;font-weight:700}
.s p{margin:var(--space-2) 0 0}
.s .muted{color:var(--muted)}
.s .card{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-card);padding:var(--space-3);margin-top:var(--space-3)}
.s .card p{margin-top:var(--space-1)}
.s .glow{box-shadow:0 0 0 1px var(--accent),0 8px 28px color-mix(in srgb,var(--accent) 28%,transparent)}
.s .grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--space-2)}
.s .grid3 .card{margin-top:var(--space-2)}
.s .lead{display:grid;grid-template-columns:2fr 1fr;gap:var(--space-2)}
.s .rail .card{padding:var(--space-2)}
.s .hero{background:var(--dark);color:var(--on-dark);border-radius:var(--r-card);padding:var(--space-4);text-align:center}
.s .hero h3{color:var(--on-dark)}.s .hero .muted{color:var(--on-dark-muted)}
.s .sbtn{display:inline-flex;align-items:center;min-height:36px;padding:0 var(--space-3);border-radius:var(--r-ctl);background:var(--accent);color:var(--on-accent);font-weight:700;margin-top:var(--space-3)}
.s .tag{display:inline-block;font:600 var(--fs-meta)/1 var(--font-mono);padding:5px 8px;border-radius:var(--r-pill);background:var(--tint);border:1px solid var(--tint-line);color:var(--ink)}
.s .st-ok{background:var(--ok-bg);color:var(--ok);border-color:transparent}
.s .st-warn{background:var(--warn-bg);color:var(--warn);border-color:transparent}
.s .st-danger{background:var(--danger-bg);color:var(--danger);border-color:transparent}
.s .pill{display:inline-block;padding:4px 8px;border-radius:var(--r-pill);color:#fff;font-weight:600}
.s table{width:100%;border-collapse:collapse;margin-top:var(--space-2)}
.s td{border-top:1px solid var(--line);padding:6px 4px}
.s code{font-family:var(--font-mono)}
.s .raw-grad{background:linear-gradient(135deg,#6d4bd8,#2f7de1);border-radius:var(--r-card);padding:var(--space-4)}
.s .glass{background:rgba(255,255,255,.18);backdrop-filter:blur(6px);border:1px solid rgba(255,255,255,.5);border-radius:var(--r-card);padding:var(--space-3);color:#fff;box-shadow:0 0 18px rgba(130,200,255,.8)}
.s .glass p{color:#fff}
`;

const html = `<!DOCTYPE html>
<html lang="en" data-theme="gemsforge" data-mode="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Never-list: the six Unsure items · GemsForge UI</title>
<style>
/* @gemsforge/tokens snapshot ${snapshot} (GemsForge theme) */
${tokens}
${css}
</style>
</head>
<body>
<main class="wrap">
<header class="intro">
<h1>Never-list: the six Unsure items</h1>
<p>Round 1 (#29) left N2, N4, N9, N10, N12 and N13 as Unsure. For each one, A shows it allowed and B shows the screen if it becomes a Never item. Answer Never, Fine or still Unsure. Built from <code>@gemsforge/tokens</code>, snapshot ${snapshot}; GemsForge/ui#183.</p>
</header>
${items.map(block).join('\n')}
</main>
</body>
</html>
`;
writeFileSync(join(root, 'design', 'picker-never-unsure.html'), html);
console.log('wrote design/picker-never-unsure.html');
