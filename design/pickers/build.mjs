// Generates the self-contained design/picker-*.html pages for GemsForge/ui#29.
// Usage (from the repo root): node design/pickers/build.mjs
// Each page embeds a snapshot of the GemsForge theme from packages/tokens/dist/tokens.css; re-run after a token change.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contrast } from '../../packages/tokens/scripts/color.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
// Scales, brand layer and the GemsForge theme: everything before the first product theme.
const tokensCss = readFileSync(join(root, 'packages', 'tokens', 'dist', 'tokens.css'), 'utf8');
const cut = tokensCss.indexOf('\n/* ', tokensCss.indexOf('[data-theme="gemsforge"][data-mode="dark"]'));
if (cut < 0) throw new Error('GemsForge theme block not found in tokens.css');
const tokens = tokensCss.slice(0, cut);
const snapshot = new Date().toISOString().slice(0, 10);

// Figtree is the free fallback in --font-sans (fonts.md); loaded so non-Apple screens render the documented stack, not system-ui.
const FONTS = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700;800&display=swap';

const base = `
/* Picker chrome. Colours, type, space and shape come from @gemsforge/tokens (GemsForge theme, copied above). */
:root{--font-body:var(--font-sans);--font-code:var(--font-mono)}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:var(--fs-body)/var(--lh-body) var(--font-body)}
.wrap{max-width:var(--layout-wrap);margin:0 auto;padding:var(--space-7) var(--space-4) var(--space-9)}
h1,h2,h3{color:var(--heading);line-height:var(--lh-title);margin:0}
.intro h1{font-size:clamp(28px,4vw,40px);font-weight:800;letter-spacing:-.01em}
.intro p{max-width:var(--layout-measure);color:var(--muted);margin:var(--space-3) 0 0}
.intro .how{color:var(--ink)}
.status{margin-top:var(--space-5);padding:var(--space-4);background:var(--surface);border:1px solid var(--line);border-radius:var(--r-card);font-size:var(--fs-small)}
.status b{color:var(--heading)}
.opts{display:grid;gap:var(--space-7);margin-top:var(--space-7)}
.opt{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-panel);padding:var(--space-5)}
.opt[data-picked]{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent)}
.opt-head{display:flex;flex-wrap:wrap;gap:var(--space-3);align-items:flex-start;justify-content:space-between}
.opt-head h2{font-size:var(--fs-h3);font-weight:700}
.code{font-family:var(--font-code);font-weight:600;color:var(--accent-text);margin-right:var(--space-2)}
.note{margin:var(--space-2) 0 0;color:var(--muted);max-width:var(--layout-measure);font-size:var(--fs-small)}
.note b{color:var(--ink)}
.controls{display:flex;gap:var(--space-2);flex-wrap:wrap}
.btn{font:600 var(--fs-small)/1 var(--font-body);min-height:var(--target-min);padding:0 var(--space-4);border-radius:var(--r-pill);border:1px solid var(--control-line);background:var(--surface);color:var(--ink);cursor:pointer}
.btn[aria-pressed="true"]{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}
.btn:focus-visible,textarea:focus-visible,input:focus-visible{outline:var(--focus-width) solid var(--focus);outline-offset:var(--focus-offset)}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:var(--space-3);margin-top:var(--space-4)}
@media (max-width:900px){.pair{grid-template-columns:1fr}}
.panel{border-radius:var(--r-card);overflow:hidden;border:1px solid var(--line);background:var(--bg);color:var(--ink)}
.panel>.mode{display:block;font:600 var(--fs-meta)/1 var(--font-code);letter-spacing:.06em;text-transform:uppercase;color:var(--muted);padding:var(--space-2) var(--space-3);border-bottom:1px solid var(--line)}
.answer{margin-top:var(--space-8);background:var(--surface);border:1px solid var(--line-strong);border-radius:var(--r-panel);padding:var(--space-5)}
.answer h2{font-size:var(--fs-h3)}
.answer label{display:block;font-weight:600;margin-top:var(--space-4)}
.answer textarea{width:100%;min-height:96px;margin-top:var(--space-2);font:var(--fs-body)/1.5 var(--font-body);color:var(--ink);background:var(--bg);border:1px solid var(--control-line);border-radius:var(--r-ctl);padding:var(--space-3)}
.answer pre{white-space:pre-wrap;font:var(--fs-small)/1.5 var(--font-code);background:var(--surface-2);border-radius:var(--r-ctl);padding:var(--space-3);margin:var(--space-3) 0}
.copied{color:var(--ok);font-weight:600;margin-left:var(--space-3)}
/* The GemsForge prism mark, G1 (decided): small five-sided gem in the prism hues. */
.mark{display:inline-block;width:18px;height:23px;flex:none;clip-path:polygon(50% 0,100% 38%,82% 100%,18% 100%,0 38%);background:conic-gradient(from 200deg,var(--prism-orchid),var(--prism-tide),var(--prism-leaf),var(--prism-sun),var(--prism-rose),var(--prism-orchid))}
/* Shared sample pieces */
.s{padding:var(--space-5);font-family:var(--font-body)}
.s .brand{display:flex;align-items:center;gap:var(--space-2);font-weight:800;color:var(--heading);font-size:var(--fs-small)}
.s .eyebrow{font:600 var(--fs-meta)/1 var(--font-code);color:var(--muted);letter-spacing:.04em}
.s h3{font-family:var(--font-heading,var(--font-body));font-weight:700;color:var(--heading)}
.s h3.display{font-family:var(--font-serif);font-weight:700;letter-spacing:-.01em}
.s p{margin:var(--space-2) 0 0;color:var(--ink)}
.s .muted{color:var(--muted)}
.s .card{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-card);padding:var(--space-4);margin-top:var(--space-4)}
.s .sbtn{display:inline-flex;align-items:center;min-height:40px;padding:0 var(--space-4);border-radius:var(--r-pill);background:var(--accent);color:var(--on-accent);font-weight:700;font-size:var(--fs-small);margin-top:var(--space-3)}
.s .tag{display:inline-block;font:600 var(--fs-meta)/1 var(--font-code);padding:5px 8px;border-radius:var(--r-pill);background:var(--tint);border:1px solid var(--tint-line);color:var(--ink)}
.s code{font-family:var(--font-code);font-size:.9em}
`;

// ask: [{ id, label }] adds radio questions named q-<id>; each answer becomes a line of the copied summary.
const script = (key, mode, max, ask = []) => `
(function(){
  var KEY='gf-picker-${key}', MODE='${mode}', MAX=${max};
  var opts=[].slice.call(document.querySelectorAll('.opt'));
  var words=document.getElementById('words'), out=document.getElementById('summary');
  var state={order:[],words:''};
  try{var saved=JSON.parse(localStorage.getItem(KEY)||'null'); if(saved&&saved.order) state=saved;}catch(e){}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}}
  function render(){
    opts.forEach(function(o){
      var id=o.dataset.id, pos=state.order.indexOf(id);
      if(pos>-1) o.setAttribute('data-picked',''); else o.removeAttribute('data-picked');
      o.querySelectorAll('[data-rank]').forEach(function(b){b.setAttribute('aria-pressed', String(pos>-1 && (MODE==='one' || +b.dataset.rank===pos+1)));});
    });
    var lines=['${key}'];
    if(MODE==='one') lines.push('Pick: '+(state.order[0]||'(none yet)'));
    else for(var i=0;i<MAX;i++) lines.push((i+1)+'. '+(state.order[i]||'(none yet)'));
    ${ask.length ? `ASK.forEach(function(q){lines.push(q.label+': '+((state.ask||{})[q.id]||'(none yet)'));});
    ` : ''}lines.push('My words: '+(state.words||'(none yet)'));
    out.textContent=lines.join('\\n');
  }
  ${ask.length ? `var ASK=${JSON.stringify(ask)};
  ASK.forEach(function(q){document.getElementsByName('q-'+q.id).forEach(function(i){
    i.checked=(state.ask||{})[q.id]===i.value;
    i.addEventListener('change',function(){state.ask=state.ask||{};state.ask[q.id]=i.value;save();render();});
  });});
  ` : ''}opts.forEach(function(o){
    o.querySelectorAll('[data-rank]').forEach(function(b){
      b.addEventListener('click',function(){
        var id=o.dataset.id, r=+b.dataset.rank-1, cur=state.order.indexOf(id);
        if(MODE==='one'){ state.order = cur===0 ? [] : [id]; }
        else if(cur===r){ state.order[r]=undefined; }
        else { if(cur>-1) state.order[cur]=undefined; state.order[r]=id; }
        state.order=state.order.slice(0,MAX); if(MODE==='one') state.order=state.order.filter(Boolean);
        save(); render();
      });
    });
  });
  if(words){ words.value=state.words||''; words.addEventListener('input',function(){state.words=words.value;save();render();}); }
  document.getElementById('copy').addEventListener('click',function(){
    var t=out.textContent, msg=document.getElementById('copied');
    function done(){msg.textContent='Copied';setTimeout(function(){msg.textContent='';},2000);}
    function fallback(){var r=document.createRange();r.selectNodeContents(out);var s=getSelection();s.removeAllRanges();s.addRange(r);msg.textContent='Select the text above and copy it';}
    if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done,fallback); else fallback();
  });
  render();
})();`;

// panels: replaces the light and dark pair under each option.
function page({ panels, file, title, h1, intro, how, status, options, sample, mode = 'one', max = 1, rankLabel, extraCss = '', answerExtra = '', before = '', optionExtra = () => '', after = '', footer = '', issue = 29, search = '', ask = [], wordsLabel = 'In your own words: why this one, and what you\'d change (this goes into the brief as written)' }) {
  const buttons = (o) => mode === 'one'
    ? `<button class="btn" type="button" data-rank="1" aria-pressed="false">Pick ${o.id}</button>`
    : Array.from({ length: max }, (_, i) => `<button class="btn" type="button" data-rank="${i + 1}" aria-pressed="false" aria-label="${rankLabel(i + 1)}: ${o.id}">${rankLabel(i + 1)}</button>`).join('');
  const opts = options.map((o) => `
<section class="opt" data-id="${o.id}" aria-labelledby="h-${o.id}">
  <div class="opt-head">
    <div><h2 id="h-${o.id}"><span class="code">${o.id}</span>${o.name}</h2><p class="note">${o.note}</p></div>
    <div class="controls" role="group" aria-label="Choose ${o.id}">${buttons(o)}</div>
  </div>
  ${panels ? panels(o) : `<div class="pair">
    <div class="panel" data-theme="gemsforge" data-mode="light"><span class="mode">Light</span>${sample(o)}</div>
    <div class="panel" data-theme="gemsforge" data-mode="dark"><span class="mode">Dark</span>${sample(o)}</div>
  </div>`}${optionExtra(o)}
</section>`).join('');
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>${search ? `\n<meta name="claude:search" content="${search}">` : ''}
<!-- GemsForge/ui#${issue} design brief picker. Self-contained: tokens copied from packages/tokens/dist/tokens.css (GemsForge theme) on ${snapshot}; regenerate with node design/pickers/build.mjs. Fonts from Google Fonts. -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${FONTS}" rel="stylesheet">
<style>
${tokens}
${base}
${extraCss}
</style>
</head>
<body>
<main class="wrap">
<header class="intro">
  <p class="eyebrow" style="font:600 var(--fs-meta)/1 var(--font-code);color:var(--muted);margin:0 0 var(--space-3)">GemsForge UI design brief · #${issue} · ${file}</p>
  <h1>${h1}</h1>
  <p>${intro}</p>
  <p class="how"><b>How to answer:</b> ${how}</p>
  <div class="status">${status}</div>
</header>
${before}<div class="opts">${opts}</div>
${after}
<section class="answer" aria-labelledby="answer-h">
  <h2 id="answer-h">Your answer</h2>
  ${answerExtra}
  <label for="words">${wordsLabel}</label>
  <textarea id="words"></textarea>
  <pre id="summary" aria-live="polite"></pre>
  <button class="btn" type="button" id="copy">Copy answer</button><span id="copied" class="copied" role="status"></span>
  <p class="note">Paste the copied answer into the PR or issue #${issue}. Your picks are kept in this browser only.</p>
</section>${footer ? `\n${footer}` : ''}
</main>
<script>${script(file.replace(/\.html$/, ''), mode, max, ask)}</script>
</body>
</html>
`;
  writeFileSync(join(root, 'design', file), html);
}

const decided = `<b>Already decided (not asked again):</b> the GemsForge brand kit is the base: forest <code>#365e3c</code>, green-black <code>#1f2a22</code>, off-white <code>#f4f4f2</code>; <b>Georgia</b> for display headings, the <b>Avenir Next</b> stack for interface text, a system monospace for code (owner direction, 7 Dec 2026); gem style <b>G1 restrained spa</b> (gems only in the small prism mark and thin accents, no gem-shaped panels). Every option below uses them. On screens without Avenir Next the text falls back to Figtree, as the tokens specify.`;

// ---------- 2. Signature element ----------
const sig = [
  { id: 'S1', name: 'The prism mark leads', note: '<b>Quiet everywhere else.</b> The small gem sits beside the wordmark and marks the page title. Nothing else carries a gem. The most restrained reading of G1.' },
  { id: 'S2', name: 'The prism thread', note: '<b>A thin five-hue line</b> under each page title and along the top of the one leading card. The gem colours appear as a thread, never as fills (G1 "thin colour accents").' },
  { id: 'S3', name: 'The forest band', note: '<b>A deep green-black header band</b> with the mark and page title, content on off-white below. Recognisable from across the room; the colour carries the brand. In dark mode the band (<code>--dark</code>) is close to the page colour today, so judge it mainly in the light panel.' },
  { id: 'S4', name: 'The soft glow card', note: '<b>The leading card glows</b> softly in forest (the existing GlowCard), with the prism mark in its corner. Every other card stays flat. One thing always leads.' },
  { id: 'S5', name: 'The display title', note: '<b>Type leads.</b> A large Georgia display title with a short forest rule above it; no colour blocks and no gem on the page title.' },
];
const sigSample = (o) => {
  const title = 'Projects';
  const lead = 'What GemsForge is building now.';
  const cards = `<div class="card" ${o.id === 'S2' ? 'style="position:relative;overflow:hidden"' : ''} ${o.id === 'S4' ? 'data-glow' : ''}>${o.id === 'S2' ? '<span class="thread" aria-hidden="true" style="position:absolute;inset:0 0 auto 0;height:3px"></span>' : ''}${o.id === 'S4' ? '<span class="mark" aria-hidden="true" style="float:right;width:14px;height:18px"></span>' : ''}
      <span class="eyebrow">Learning · devwiki</span>
      <h3 style="font-size:var(--fs-card-title);margin-top:var(--space-2)">Learn how software systems fit together</h3>
      <p class="muted" style="font-size:var(--fs-small)">Concept first: a map of the system, then cards worth collecting.</p>
    </div>
    <div class="card" style="padding:var(--space-3) var(--space-4)"><span class="eyebrow">Wellbeing · Aura Logbook</span><p style="margin-top:var(--space-1);font-weight:600">A calm journal for reflection</p></div>`;
  if (o.id === 'S3') return `<div class="s" style="padding:0">
    <div style="background:var(--dark);color:var(--on-dark);padding:var(--space-5);border-bottom:1px solid var(--line-strong)">
      <div class="brand" style="color:var(--on-dark)"><span class="mark" aria-hidden="true"></span>GemsForge</div>
      <h3 class="display" style="font-size:32px;margin-top:var(--space-5);color:var(--on-dark)">${title}</h3>
      <p style="color:var(--on-dark-muted)">${lead}</p>
    </div>
    <div style="padding:0 var(--space-5) var(--space-5)">${cards}</div></div>`;
  const head = {
    S1: `<h3 class="display" style="font-size:32px;margin-top:var(--space-5);display:flex;gap:var(--space-3);align-items:center"><span class="mark" aria-hidden="true" style="width:22px;height:28px"></span>${title}</h3>`,
    S2: `<h3 class="display" style="font-size:32px;margin-top:var(--space-5)">${title}</h3><span class="thread" aria-hidden="true" style="display:block;width:72px;height:3px;border-radius:2px;margin-top:var(--space-2)"></span>`,
    S4: `<h3 class="display" style="font-size:32px;margin-top:var(--space-5)">${title}</h3>`,
    S5: `<span aria-hidden="true" style="display:block;width:40px;height:4px;background:var(--accent);margin-top:var(--space-6)"></span><h3 class="display" style="font-size:46px;font-weight:700;letter-spacing:-.015em;margin-top:var(--space-3);line-height:1.05">${title}</h3>`,
  }[o.id];
  return `<div class="s"><div class="brand">${o.id === 'S1' || o.id === 'S4' || o.id === 'S2' ? '<span class="mark" aria-hidden="true"></span>' : ''}GemsForge</div>${head}<p class="muted">${lead}</p>${cards}</div>`;
};
page({
  file: 'picker-signature.html',
  title: 'GemsForge signature element',
  h1: 'What should people remember about a GemsForge screen?',
  intro: 'The signature element is the one thing that shows up on every main screen and makes it recognisably GemsForge. All five options keep G1 (gems only in the small mark and thin accents). Page titles use Georgia, the brand display font.',
  how: 'press <b>First choice</b> on the one you want most. If a second one should appear too, press <b>Second choice</b> on it. Leave it empty if one is enough.',
  status: decided,
  options: sig,
  mode: 'rank', max: 2, rankLabel: (n) => (n === 1 ? 'First choice' : 'Second choice'),
  extraCss: `.thread{background:linear-gradient(90deg,var(--prism-orchid),var(--prism-tide),var(--prism-leaf),var(--prism-sun),var(--prism-rose))}
.s .card[data-glow]{border-color:var(--tint-line);box-shadow:0 0 0 1px var(--tint-line),0 14px 40px color-mix(in oklab,var(--accent) 28%,transparent)}`,
  sample: sigSample,
});

// ---------- 3. Layout density ----------
const projects = [
  ['devwiki', 'Learn how software systems fit together', 'Learning', 'In build'],
  ['Aura Logbook', 'A calm journal for reflection', 'Wellbeing', 'Live'],
  ['GemsForgeAPI Console', 'Manage the GemsForge platform', 'Platform', 'Live'],
  ['@gemsforge/ui', 'One design system for every project', 'Design system', 'v0'],
];
const dens = [
  { id: 'L1', name: 'Airy, one column', note: '<b>Reading pace.</b> One narrow column, generous space, one item per row with its sentence. Best for the company site and docs; slow for daily tools.' },
  { id: 'L2', name: 'Comfortable cards', note: '<b>Balanced.</b> A two-column grid where the newest item leads at double width. Room for a short sentence per item.' },
  { id: 'L3', name: 'Focus + side rail', note: '<b>One main object</b> with a slim rail beside it for context (filters, related items). devwiki\'s owner-picked layout; the rail drops below on phones.' },
  { id: 'L4', name: 'Compact list', note: '<b>Work pace.</b> A tight table with small type and short rows. Most information per screen; feels like an admin tool.' },
];
const pill = (s) => `<span class="tag">${s}</span>`;
const densSample = (o) => {
  const head = `<div class="brand"><span class="mark" aria-hidden="true"></span>GemsForge</div>`;
  if (o.id === 'L1') return `<div class="s" style="padding:var(--space-7) var(--space-6)">${head}<h3 style="font-size:30px;margin-top:var(--space-6)">Projects</h3>
    ${projects.slice(0, 3).map((p) => `<div style="margin-top:var(--space-6);max-width:46ch"><span class="eyebrow">${p[2]}</span><p style="font-weight:700;font-size:var(--fs-lead);margin-top:var(--space-1)">${p[0]}</p><p class="muted">${p[1]}.</p></div>`).join('')}</div>`;
  if (o.id === 'L2') return `<div class="s">${head}<h3 style="font-size:26px;margin-top:var(--space-4)">Projects</h3>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--space-3)">
    ${projects.map((p, i) => `<div class="card" style="${i === 0 ? 'grid-column:1/-1;' : ''}margin-top:0"><span class="eyebrow">${p[2]}</span><p style="font-weight:700;margin-top:var(--space-1)">${p[0]}</p><p class="muted" style="font-size:var(--fs-small)">${p[1]}.</p></div>`).join('')}</div></div>`;
  if (o.id === 'L3') return `<div class="s">${head}
    <div style="display:flex;flex-wrap:wrap;gap:var(--space-4);margin-top:var(--space-4)">
      <div style="flex:3 1 220px"><span class="eyebrow">Learning</span><h3 style="font-size:26px;margin-top:var(--space-1)">devwiki</h3><p>Learn how software systems fit together: a map of the system, then cards worth collecting.</p><span class="sbtn">Open devwiki</span></div>
      <aside style="flex:1 1 140px;border-left:2px solid var(--line);padding-left:var(--space-3);font-size:var(--fs-small)"><p class="eyebrow" style="margin:0">Other projects</p>${projects.slice(1).map((p) => `<p style="margin-top:var(--space-2);font-weight:600">${p[0]}</p>`).join('')}</aside>
    </div></div>`;
  return `<div class="s" style="padding:var(--space-4)">${head}<h3 style="font-size:20px;margin-top:var(--space-3)">Projects</h3>
    <table style="width:100%;border-collapse:collapse;font-size:var(--fs-caption);margin-top:var(--space-2)"><thead><tr style="text-align:left;color:var(--muted)"><th style="padding:6px 4px;font-weight:600">Name</th><th style="padding:6px 4px;font-weight:600">Area</th><th style="padding:6px 4px;font-weight:600">Status</th></tr></thead>
    <tbody>${projects.map((p) => `<tr style="border-top:1px solid var(--line)"><td style="padding:6px 4px;font-weight:600">${p[0]}</td><td style="padding:6px 4px">${p[2]}</td><td style="padding:6px 4px">${pill(p[3])}</td></tr>`).join('')}</tbody></table></div>`;
};
page({
  file: 'picker-density.html',
  title: 'GemsForge layout density',
  h1: 'How full should a GemsForge screen feel?',
  intro: 'The same four GemsForge projects, laid out four ways. This sets the default density for the shared layouts; an app can still choose another where its brief says so (devwiki already uses focus + side rail).',
  how: 'press <b>Pick</b> on the density that should be the GemsForge default.',
  status: decided,
  options: dens,
  sample: densSample,
});

// ---------- 4. Mood (rank 3) ----------
const moods = [
  { id: 'M1', name: 'Calm', note: '<b>Unhurried and restful.</b> Soft surfaces, lots of air, gentle words. Aura\'s spa feel, applied to the company.', copy: 'Take your time. Everything you need is here when you’re ready.', style: 'padding:var(--space-7) var(--space-6)', r: 'var(--r-panel)' },
  { id: 'M2', name: 'Precise', note: '<b>Engineered and exact.</b> Clear labels, monospace details, nothing decorative. A tool you trust with real work.', copy: 'Three components changed. Contracts valid. 0 accessibility violations.', style: 'padding:var(--space-4)', r: '6px', mono: true },
  { id: 'M3', name: 'Warm and human', note: '<b>Friendly and plain-spoken.</b> Short, kind sentences, people first, never jargon. Digital literacy for everyone.', copy: 'New to this? We’ll walk you through it, one step at a time.', style: 'padding:var(--space-5)', r: 'var(--r-card)' },
  { id: 'M4', name: 'Considered', note: '<b>Quietly editorial.</b> Fewer, better words; strong type; things placed on purpose. Thoughtful rather than busy.', copy: 'Good systems disappear. What remains is the work, made clearer.', style: 'padding:var(--space-6)', r: '4px', serif: true },
  { id: 'M5', name: 'Confident', note: '<b>Professional and assured.</b> Direct statements, solid forest fills, clear calls to action. Ready for clients.', copy: 'Accessible, maintainable systems, delivered and supported.', style: 'padding:var(--space-5)', r: 'var(--r-ctl)', solid: true },
  { id: 'M6', name: 'Playful', note: '<b>Light and lively.</b> Small moments of delight, rounder shapes, a wink in the copy. Grown-up, never childish.', copy: 'Nice — that’s your first component shipped. On to the next gem.', style: 'padding:var(--space-5)', r: '999px', play: true },
];
page({
  file: 'picker-mood.html',
  title: 'GemsForge mood ranking',
  h1: 'Which three moods, in order?',
  intro: 'Mood decides what wins when two good ideas conflict. Each sample shows the same small moment (a status message on the GemsForge UI catalog) in that mood’s shape and tone of voice. Colours and fonts are the same throughout (M4 shows its title in Georgia, the brand display font); only the feel changes.',
  how: 'press <b>1st</b>, <b>2nd</b> and <b>3rd</b> on three moods. The first one wins conflicts.',
  status: decided,
  options: moods,
  mode: 'rank', max: 3, rankLabel: (n) => ['1st', '2nd', '3rd'][n - 1],
  sample: (o) => `<div class="s" style="${o.style}">
    <div class="brand"><span class="mark" aria-hidden="true"></span>GemsForge UI</div>
    <div class="card" style="border-radius:${o.r === '999px' ? '24px' : o.r};${o.solid ? 'background:var(--accent);border-color:var(--accent);color:var(--on-accent)' : ''}">
      <h3 style="font-size:${o.serif ? '26px' : '20px'};${o.serif ? 'font-family:var(--font-serif);' : ''}${o.solid ? 'color:var(--on-accent);' : ''}">${o.mono ? '<code>catalog</code> build passed' : o.id === 'M6' ? 'You did it!' : o.id === 'M1' ? 'All is well' : o.id === 'M3' ? 'Welcome to the catalog' : o.id === 'M4' ? 'The catalog' : 'Your design system'}</h3>
      <p style="${o.mono ? 'font-family:var(--font-code);font-size:var(--fs-caption);' : ''}${o.solid ? 'color:var(--on-accent)' : ''}">${o.copy}</p>
      <span class="sbtn" style="border-radius:${o.r};${o.solid ? 'background:var(--surface);color:var(--accent-text)' : ''}${o.play ? ';transform:rotate(-1.5deg)' : ''}">${o.mono ? 'View report' : o.id === 'M6' ? 'Keep going' : o.id === 'M1' ? 'Continue when ready' : o.id === 'M3' ? 'Show me around' : o.id === 'M4' ? 'Read more' : 'Get started'}</span>
    </div></div>`,
});

// ---------- 5. Never-list interview ----------
const nevers = [
  ['N1', 'Hero + three cards', 'A centred headline, subtitle and button, then three equal feature cards.', 'devwiki never-list (owner)'],
  ['N2', 'Same-size grids where nothing leads', 'Every block the same size and weight.', 'devwiki never-list (owner)'],
  ['N3', 'Dashboard chrome', 'Admin sidebar with stat tiles and charts as the default screen.', 'devwiki never-list (owner)'],
  ['N4', 'Marketing landing page inside an app', 'Pitch copy on a screen people use to work.', 'devwiki never-list (owner)'],
  ['N5', 'Emoji or stock icon sets', 'Emoji or generic icon packs standing in for meaning or diagrams.', 'devwiki never-list (owner)'],
  ['N6', 'Fake metrics', 'Streak flames, XP, leaderboards, vanity numbers.', 'devwiki never-list (owner)'],
  ['N7', 'Changing the logo or wordmark', 'Recolouring, gradients, uppercase, tagline lockups.', 'devwiki never-list (owner, for the devwiki logo)'],
  ['N8', 'Gem-shaped panels', 'Faceted or chamfered cards and buttons, saturated gem fills (G2).', 'Implied by G1, not yet said as a never'],
  ['N9', 'Prism colours as text or fills', 'Gem hues behind text, as status, or as large areas.', 'Token rule today (proposed)'],
  ['N10', 'Purple/blue gradients and glassmorphism', 'Gradient backgrounds, frosted glass, blurred glows, neon.', 'devwiki proposed never'],
  ['N11', 'Warm beige or linen pages', 'Kraft, parchment or linen page colours.', 'devwiki owner never (for devwiki)'],
  ['N12', 'Title Case Headings and exclamation marks', 'Shouty or hype copy: "Unlock Your Potential!"', 'devwiki proposed never'],
  ['N13', 'Bubbly or rounded display fonts', 'Unbounded, Comfortaa, soft Fraunces-style blobs.', 'devwiki owner never (T6, T8)'],
  ['N14', 'Colour as the only signal', 'Status or meaning shown by colour without text or an icon.', 'Accessibility checklist (proposed)'],
];
// Visual examples for the less obvious items, shown inside their own question (not in a separate list above).
const nvExamples = [
  { id: 'N1', name: 'N1 Hero + three cards', html: `<div class="s" style="text-align:center"><h3 style="font-size:24px">Build the future, faster</h3><p class="muted">The all-in-one platform for modern teams.</p><span class="sbtn">Get started</span><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:16px">${'<div class="card" style="margin:0;height:56px"></div>'.repeat(3)}</div></div>` },
  { id: 'N3', name: 'N3 Dashboard chrome', html: `<div class="s" style="display:flex;gap:10px"><div style="width:52px;background:var(--surface-2);border-radius:8px"></div><div style="flex:1"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${'<div class="card" style="margin:0"><b>128</b><p class="muted" style="font-size:12px;margin:0">metric</p></div>'.repeat(3)}</div><div class="card" style="height:60px"></div></div></div>` },
  { id: 'N8', name: 'N8 Gem-shaped panel', html: `<div class="s"><div style="padding:16px;color:#fff;background:var(--prism-tide);clip-path:polygon(14px 0,calc(100% - 14px) 0,100% 14px,100% calc(100% - 14px),calc(100% - 14px) 100%,14px 100%,0 calc(100% - 14px),0 14px)"><b>Faceted card</b><p style="margin:4px 0 0;color:#fff">Saturated gem fill.</p></div></div>` },
  { id: 'N10', name: 'N10 Gradient and glass', html: `<div class="s" style="background:linear-gradient(135deg,#6d4bd8,#2f7de1);border-radius:12px"><div style="background:rgba(255,255,255,.18);backdrop-filter:blur(6px);border:1px solid rgba(255,255,255,.4);border-radius:12px;padding:14px;color:#fff"><b>Glass card</b><p style="margin:4px 0 0;color:#fff">Frosted, glowing.</p></div></div>` },
];
const exampleFor = Object.fromEntries(nvExamples.map((e) => [e.id, e.html]));
const neverRows = nevers.map(([id, name, desc, src]) => `
<fieldset class="nv${exampleFor[id] ? ' nv--ex' : ''}" data-nv="${id}">
  <legend><span class="code">${id}</span>${name}</legend>
  <div class="nv-body">
    <div>
      <p class="note">${desc} <span class="src">Seen before: ${src}.</span></p>
      <div class="choices">
        <label><input type="radio" name="${id}" value="Never"> Never</label>
        <label><input type="radio" name="${id}" value="Fine"> Fine</label>
        <label><input type="radio" name="${id}" value="Unsure"> Unsure</label>
      </div>
    </div>
    ${exampleFor[id] ? `<figure class="nv-ex panel" data-theme="gemsforge" data-mode="light"><figcaption class="mode">Example of ${id}</figcaption>${exampleFor[id]}</figure>` : ''}
  </div>
</fieldset>`).join('');

page({
  file: 'picker-never.html',
  title: 'GemsForge never-list',
  h1: 'What should never appear in GemsForge UI?',
  intro: 'The never-list is what UI checks test every screen against. Some items below come from devwiki’s brief, where you decided them for devwiki only; this page asks whether they hold for GemsForge as a whole. The less obvious items show a small example beside their question.',
  how: 'work down the list and answer <b>Never</b>, <b>Fine</b> (fine, or fine sometimes) or <b>Unsure</b> for each item. The bar at the bottom of the screen counts your answers and has the <b>Copy answer</b> button, so you never need to scroll back. Only items you mark <b>Never</b> become owner decisions.',
  status: decided,
  options: [],
  sample: () => '',
  extraCss: `.opts{display:none}
.answer{margin-top:var(--space-6);padding-bottom:var(--space-9)}
.nv{border:1px solid var(--line);border-radius:var(--r-card);padding:var(--space-3) var(--space-4);margin:var(--space-3) 0 0;background:var(--bg)}
.nv legend{font-weight:700;padding:0 var(--space-1);color:var(--heading)}
.nv .src{display:block;font-size:var(--fs-caption)}
.nv .note{margin-top:0}
.nv-body{display:grid;gap:var(--space-3)}
@media (min-width:760px){.nv--ex .nv-body{grid-template-columns:1fr 300px;align-items:start}}
.nv-ex{margin:0;font-size:var(--fs-small)}
.nv[data-answered]{border-color:var(--tint-line);background:var(--tint)}
.choices{display:flex;flex-wrap:wrap;gap:var(--space-2);margin-top:var(--space-2)}
.choices label{display:flex;align-items:center;gap:var(--space-2);min-height:var(--target-min);margin:0;padding:0 var(--space-3);border:1px solid var(--control-line);border-radius:var(--r-pill);background:var(--surface);font-weight:600;cursor:pointer}
.choices label:has(input:checked),.choices label[data-checked]{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}
.choices label:has(input:focus-visible){outline:var(--focus-width) solid var(--focus);outline-offset:var(--focus-offset)}
.choices input{width:18px;height:18px;margin:0;accent-color:var(--accent)}
@media (max-width:600px){.choices{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--space-1)}.choices label{justify-content:center;padding:0 var(--space-2);gap:var(--space-1)}}
.nv-bar{position:sticky;bottom:0;z-index:2;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--space-3);margin:var(--space-6) calc(-1 * var(--space-4)) 0;padding:var(--space-3) var(--space-4);background:var(--surface);border-top:1px solid var(--line-strong);box-shadow:0 -6px 18px rgba(20,14,8,.08)}
.nv-bar b{color:var(--heading)}`,
  wordsLabel: 'Anything to explain about your answers (this goes into the brief as written)',
  answerExtra: `<p class="note">The never-list questions (${nevers.length}):</p>${neverRows}
  <label for="more">Anything else you never want to see?</label>
  <textarea id="more"></textarea>`,
  footer: `<div class="nv-bar"><span id="progress" role="status"><b>0 of ${nevers.length}</b> answered</span><span><button class="btn" type="button" id="copy-bar">Copy answer</button> <span id="copied-bar" class="copied" role="status"></span></span></div>`,
});

// Never page needs its own summary: patch the script for radios.
{
  const p = join(root, 'design', 'picker-never.html');
  let html = readFileSync(p, 'utf8');
  html = html.replace(/<script>[\s\S]*<\/script>/, `<script>
(function(){
  var KEY='gf-picker-never', out=document.getElementById('summary'), words=document.getElementById('words'), more=document.getElementById('more');
  var state={}; try{state=JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch(e){}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}}
  var sets=[].slice.call(document.querySelectorAll('.nv'));
  var prog=document.getElementById('progress');
  function render(){
    var g={Never:[],Fine:[],Unsure:[],'Not answered':[]}, n=0;
    sets.forEach(function(f){if(state[f.dataset.nv]){n++;f.setAttribute('data-answered','');}else f.removeAttribute('data-answered');f.querySelectorAll('label').forEach(function(l){var i=l.querySelector('input');if(i&&i.value===state[f.dataset.nv])l.setAttribute('data-checked','');else l.removeAttribute('data-checked');});});
    if(prog) prog.innerHTML='<b>'+n+' of '+sets.length+'</b> answered'+(n===sets.length?': ready to copy':'');
    sets.forEach(function(f){var id=f.dataset.nv, name=f.querySelector('legend').textContent.replace(id,'');g[state[id]||'Not answered'].push(id+' '+name);});
    var lines=['picker-never'];
    Object.keys(g).forEach(function(k){if(g[k].length) lines.push(k+': '+g[k].join('; '));});
    lines.push('Also never: '+(state.more||'(none)'));
    lines.push('My words: '+(state.words||'(none yet)'));
    out.textContent=lines.join('\\n');
  }
  sets.forEach(function(f){var id=f.dataset.nv;f.querySelectorAll('input').forEach(function(i){if(state[id]===i.value)i.checked=true;i.addEventListener('change',function(){state[id]=i.value;save();render();});});});
  words.value=state.words||''; more.value=state.more||'';
  words.addEventListener('input',function(){state.words=words.value;save();render();});
  more.addEventListener('input',function(){state.more=more.value;save();render();});
  function copy(msgId){var m=document.getElementById(msgId);function fallback(){var r=document.createRange();r.selectNodeContents(out);var s=getSelection();s.removeAllRanges();s.addRange(r);out.scrollIntoView({block:'center'});m.textContent='Select the text above and copy it';}if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(out.textContent).then(function(){m.textContent='Copied';setTimeout(function(){m.textContent='';},2000);},fallback);else fallback();}
  document.getElementById('copy').addEventListener('click',function(){copy('copied');});
  var bar=document.getElementById('copy-bar'); if(bar) bar.addEventListener('click',function(){copy('copied-bar');});
  render();
})();
</script>`);
  writeFileSync(p, html);
}
console.log('ok');

// ---------- 6. Forest band treatment (GemsForge/ui#66) ----------
// The owner found the first band "pretty amateur". Four structurally different directions on the same
// wireframe-starter screen (list and detail in the app frame), plus the current build for reference.
const bandCss = `
.m{font-family:var(--font-body);font-size:13px;line-height:1.45;background:var(--bg);color:var(--ink)}
.m *{box-sizing:border-box}
.m-head{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 14px;background:var(--surface);border-bottom:1px solid var(--line)}
.m-brand{display:flex;align-items:center;gap:6px;font-weight:800;color:var(--heading)}
.m-brand .mark{width:12px;height:15px}
.m-pill{display:inline-flex;align-items:center;min-height:28px;padding:0 10px;border-radius:var(--r-ctl);border:1px solid var(--control-line);font-weight:700;font-size:12px;color:var(--heading);background:var(--surface)}
.m-body{display:grid;grid-template-columns:92px minmax(0,1fr)}
.m-nav{padding:10px 6px;display:grid;gap:4px;align-content:start;border-right:1px solid var(--line);background:var(--bg)}
.m-nav span{padding:6px 8px;border-radius:8px;font-weight:600;border:1px solid transparent}
.m-nav .cur{background:var(--tint);border-color:var(--tint-line);color:var(--accent-text)}
.m-main{padding:14px;display:grid;gap:12px;align-content:start;min-width:0}
.m-cols{display:grid;grid-template-columns:1fr 1.6fr;gap:10px}
.m-card{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:12px;min-width:0}
.m-card.quiet{background:var(--surface-2)}
.m-card b{display:block;color:var(--heading);font-size:14px}
.m-card ul{margin:6px 0 0;padding-left:16px}
.m-card .t{display:inline-block;margin-top:6px;font-size:11px;font-weight:600;padding:1px 7px;border-radius:999px;background:var(--surface-2);box-shadow:inset 0 0 0 1px var(--line-strong);color:var(--muted)}
.m-band{background:var(--dark);color:var(--on-dark);border-bottom:1px solid var(--line-strong)}
.m-band .lead{color:var(--on-dark-muted);margin:4px 0 0}
.m-band .act{display:inline-flex;align-items:center;min-height:30px;padding:0 12px;border-radius:var(--r-ctl);font-weight:700;font-size:12px;background:var(--on-dark);color:var(--dark);white-space:nowrap}
.m-serif{font-family:var(--font-serif);font-weight:700;letter-spacing:-.01em;color:var(--on-dark);margin:0;line-height:1.1}
.m-kicker{font:600 10px/1 var(--font-code);letter-spacing:.12em;text-transform:uppercase;color:var(--on-dark-muted);display:flex;align-items:center;gap:6px}
.m-kicker .mark{width:9px;height:12px}
.m-row{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px}
.m-rule{display:block;width:36px;height:2px;border-radius:2px;margin-top:6px;background:linear-gradient(90deg,var(--prism-orchid),var(--prism-tide),var(--prism-leaf),var(--prism-sun),var(--prism-rose))}
`;
const list = `<div class="m-card quiet"><b>All items</b><ul><li><strong>First item</strong></li><li>Second item</li><li>Third item</li></ul></div>`;
const detail = `<div class="m-card"><b>First item</b><span class="muted">What the item is, in one line.</span><br><span class="t">Status</span></div>`;
const nav = `<div class="m-nav"><span>Home</span><span class="cur">Items</span><span>Settings</span></div>`;
const head = (dark) => `<div class="m-head"${dark ? ' style="background:var(--dark);border-color:transparent"' : ''}><span class="m-brand"${dark ? ' style="color:var(--on-dark)"' : ''}><span class="mark" aria-hidden="true"></span>Product name</span><span class="m-pill"${dark ? ' style="background:transparent;color:var(--on-dark);border-color:var(--on-dark-muted)"' : ''}>Account</span></div>`;
const bandOptions = [
  { id: 'B0', name: 'As built (for comparison)', note: '<b>The current band.</b> White app header, then a dark slab beside the sidebar; bold interface title with the gem and rainbow rule; a white outline button. Shown only so you can compare.',
    html: `<div class="m">${head(false)}<div class="m-body">${nav}<div><div class="m-band" style="padding:16px 14px"><div class="m-row"><div><div style="display:flex;align-items:center;gap:8px"><span class="mark" aria-hidden="true" style="width:14px;height:18px"></span><b style="font-size:19px;color:var(--on-dark)">Items</b></div><span class="m-rule"></span><p class="lead">Everything in one list.</p></div><span class="m-pill" style="background:var(--surface);color:var(--accent-text);border-color:var(--accent-text)">New item</span></div></div><div class="m-main"><div class="m-cols">${list}${detail}</div></div></div></div></div>` },
  { id: 'B1', name: 'The header is the band', note: '<b>One dark top, not two bars.</b> The app header turns forest and grows to hold the page title in Georgia, the line and the action, across the whole window. The sidebar and page start below on the light page.',
    html: `<div class="m"><div class="m-band" style="border-bottom:0">${head(true)}<div style="padding:6px 14px 18px 106px"><div class="m-row"><div><h3 class="m-serif" style="font-size:28px">Items</h3><p class="lead">Everything in one list.</p></div><span class="act">New item</span></div></div></div><div class="m-body">${nav}<div class="m-main"><div class="m-cols">${list}${detail}</div></div></div></div>` },
  { id: 'B2', name: 'Content rises into the band', note: '<b>Depth instead of a slab.</b> The band holds a Georgia title; the cards below start inside it and overlap its lower edge, so band and content read as one surface. Common in polished dashboards.',
    html: `<div class="m">${head(false)}<div class="m-body">${nav}<div><div class="m-band" style="padding:16px 14px 44px;border-bottom:0"><div class="m-row"><div><h3 class="m-serif" style="font-size:26px">Items</h3><p class="lead">Everything in one list.</p></div><span class="act">New item</span></div></div><div class="m-main" style="margin-top:-32px"><div class="m-cols">${list.replace('m-card quiet', 'm-card" style="box-shadow:var(--sh-2)')}${detail.replace('m-card', 'm-card" style="box-shadow:var(--sh-2)')}</div></div></div></div></div>` },
  { id: 'B3', name: 'Band across the whole window', note: '<b>Literal edge to edge.</b> A light header, then the band runs under it across the full window, over the sidebar column too; the navigation starts below the band. Georgia title; the gem stays in the brand only.',
    html: `<div class="m">${head(false)}<div class="m-band" style="padding:18px 14px 18px 106px"><div class="m-row"><div><h3 class="m-serif" style="font-size:28px">Items</h3><p class="lead">Everything in one list.</p></div><span class="act">New item</span></div></div><div class="m-body">${nav}<div class="m-main"><div class="m-cols">${list}${detail}</div></div></div></div>` },
  { id: 'B4', name: 'Refined in place', note: '<b>Same position as now, cleaned up.</b> A small kicker with the gem above a large Georgia title, no rainbow rule, more air, and a solid light button. The least structural change.',
    html: `<div class="m">${head(false)}<div class="m-body">${nav}<div><div class="m-band" style="padding:22px 18px"><div class="m-row"><div><span class="m-kicker"><span class="mark" aria-hidden="true"></span>Workspace</span><h3 class="m-serif" style="font-size:30px;margin-top:8px">Items</h3><p class="lead">Everything in one list.</p></div><span class="act">New item</span></div></div><div class="m-main"><div class="m-cols">${list}${detail}</div></div></div></div></div>` },
];
page({
  file: 'picker-band.html',
  title: 'GemsForge forest band',
  h1: 'How should the forest band sit on a screen?',
  intro: 'The forest band (your signature pick S3) on the wireframe starter screen: a list beside the chosen item, in the app frame. B0 is the current build, for comparison; B1–B4 change the structure, not just the colour. Page titles use Georgia, the decided display font. In dark mode the band is close to the page colour in every option; #64 fixes that colour, so judge the structure mainly in the light panel.',
  how: 'press <b>Pick</b> on the direction to build, and say in your words what works or what to change.',
  status: decided,
  options: bandOptions.map(({ id, name, note, html }) => ({ id, name, note, html })),
  sample: (o) => o.html,
  extraCss: bandCss,
});
console.log('band ok');

// ---------- 7. Control corner radius (GemsForge/ui#65) ----------
// The samples are the real gf-* controls: their rules are copied from components.css, and each option only sets --r-ctl.
const componentsCss = readFileSync(join(root, 'packages', 'tokens', 'components', 'components.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const controlRules = [...componentsCss.matchAll(/^  ([.:][^{}@]*)\{([^{}]*)\}/gm)]
  .filter(([, selector]) => /^:focus-visible\s*$|\.gf-(btn|field|label|hint|error|input|badge|tag|tag-list|card|card__title|card__body|segmented|dialog|dialog__\w+)(--[\w-]+)?(?![\w-])/.test(selector)
    && !/gf-(compact|dialog-overlay|tag-group|card--)/.test(selector))
  .map(([rule]) => rule.trimEnd());
for (const name of ['.gf-btn', '.gf-input', '.gf-dialog__close', '.gf-segmented', '.gf-tag', '.gf-card', ':focus-visible']) {
  if (!controlRules.some((rule) => rule.trimStart().startsWith(`${name} {`))) throw new Error(`${name} not found in components.css`);
}
const themeBlock = (name) => {
  const block = tokensCss.match(new RegExp(`\\[data-theme="${name}"\\] \\{[^}]*\\}`));
  if (!block) throw new Error(`${name} theme block not found in tokens.css`);
  return block[0];
};
const cornerCss = `
/* Copied from packages/tokens/components/components.css: the controls these samples show. */
@layer gf.components{
${controlRules.join('\n')}
}
/* Client theme sample, copied from tokens.css */
${themeBlock('espresso')}
.cs{display:grid;gap:var(--space-5);padding:var(--space-4);font-size:var(--fs-small)}
.cs>div{display:grid;gap:var(--space-2);min-width:0}
.cs .gf-field{margin:0}
.cap{font-size:var(--fs-caption);color:var(--muted)}
.row{display:flex;flex-wrap:wrap;gap:var(--space-3);align-items:center}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-3);align-items:start}
.cs .gf-dialog{position:static;width:100%;max-height:none;margin:0}
.focused{outline:var(--focus-width) solid var(--focus);outline-offset:var(--focus-offset)}
.client{margin-top:var(--space-3)}
.client .cs{grid-template-columns:repeat(2,minmax(0,1fr))}
.strip{margin-top:var(--space-7);background:var(--surface);border:1px solid var(--line);border-radius:var(--r-panel);padding:var(--space-5)}
.strip h2{font-size:var(--fs-h3)}
.strip-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--space-4);margin-top:var(--space-4)}
.strip-grid>div{display:grid;gap:var(--space-3);justify-items:start;align-content:start;min-width:0}
.big{zoom:2}
.ask{border:0;padding:0;margin:var(--space-4) 0 0}
.ask legend{padding:0;font-weight:600}
.ask .note{margin-bottom:var(--space-2)}
.ask label{display:flex;gap:var(--space-3);align-items:center;min-height:var(--target-min);margin:0;font-weight:400;cursor:pointer}
.ask input{width:20px;height:20px;margin:0;flex:none;accent-color:var(--accent)}
@media (max-width:900px){.strip-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.client .cs{grid-template-columns:minmax(0,1fr)}}
@media (max-width:600px){.opt,.strip,.answer{padding:var(--space-4)}.two{grid-template-columns:minmax(0,1fr)}}
`;
let cornerId = 0;
const cornerButtons = `<div><span class="cap">Buttons: solid, outline, ghost, and one with keyboard focus</span><div class="row"><button class="gf-btn" type="button">Save entry</button><button class="gf-btn gf-btn--outline" type="button">Preview</button><button class="gf-btn gf-btn--ghost" type="button">Cancel</button><button class="gf-btn gf-btn--secondary focused" type="button">Focused</button></div></div>`;
const cornerFields = () => {
  const n = ++cornerId;
  return `<div class="two"><div class="gf-field"><label class="gf-label" for="cn-${n}">Entry title</label><input class="gf-input" id="cn-${n}" value="Release notes" autocomplete="off"></div><div class="gf-field"><label class="gf-label" for="ce-${n}">Email address</label><input class="gf-input" id="ce-${n}" value="name@example" autocomplete="off" aria-invalid="true" aria-describedby="cx-${n}"><p class="gf-error" id="cx-${n}">Add the rest of the address, like name@example.com</p></div></div>`;
};
const cornerTags = `<div><span class="cap">Tags (pill-shaped in every option) and a view switch</span><div class="row"><span class="gf-badge gf-tag gf-badge--ok">Published</span><span class="gf-badge gf-tag">Draft</span><button class="gf-badge gf-tag gf-badge--accent gf-tag--removable" type="button" aria-label="Remove filter Open">Open <span aria-hidden="true">×</span></button><span class="gf-segmented" role="group" aria-label="View"><button type="button" aria-pressed="true">List</button><button type="button" aria-pressed="false">Board</button></span></div></div>`;
const cornerDialog = `<div><span class="cap">Dialog (its own corner stays 22px)</span><div class="gf-dialog" role="group" aria-label="Dialog sample"><div class="gf-dialog__inner"><div class="gf-dialog__header"><h3 class="gf-dialog__title">Delete this entry?</h3><button class="gf-dialog__close" type="button" aria-label="Close"><span aria-hidden="true">×</span></button></div><p class="gf-dialog__description">You can't undo this.</p><div class="gf-dialog__actions"><button class="gf-btn gf-btn--secondary" type="button">Keep entry</button><button class="gf-btn gf-btn--danger" type="button">Delete entry</button></div></div></div></div>`;
const cornerCard = `<div><span class="cap">Card, for scale (stays 16px)</span><div class="gf-card"><h3 class="gf-card__title">Release notes</h3><p class="gf-card__body">Three entries are ready to publish.</p><div class="row" style="margin-top:var(--space-4)"><button class="gf-btn" type="button">Publish</button></div></div></div>`;
const cornerOptions = [
  { id: 'R10', px: 10, name: '10px, as it is today', note: '<b>No change.</b> The softest of the four, and the closest to the 16px card corner.' },
  { id: 'R8', px: 8, name: '8px', note: '<b>A small step squarer.</b> Half the card corner. The Tamagui console buttons and fields already use 8px from their own setting.' },
  { id: 'R6', px: 6, name: '6px', note: '<b>The corner in the M2 “precise” sample</b> you ranked first. The compact dashboard size already uses 6px, so both sizes would match.' },
  { id: 'R4', px: 4, name: '4px', note: '<b>The squarest.</b> The compact dashboard size is fixed at 6px, so compact controls would look rounder than full-size ones until that is changed too.' },
];
page({
  file: 'picker-corners.html',
  issue: 65,
  title: 'GemsForge control corners',
  search: 'A design picker comparing four corner sizes (10px, 8px, 6px and 4px) for GemsForge buttons, text fields and other controls, in light, dark and one client theme. The reader picks one, answers whether client themes keep 10px, and copies the answer. Also known as a border radius or button shape comparison.',
  h1: 'How square should buttons and fields be?',
  intro: 'You ranked the “precise” mood first and liked its button shape. These are the real GemsForge controls at four corner sizes. The corner is shared, so your pick also reaches menu links, alerts, list rows and the dialog’s close button. Cards, dialogs and tags keep their own corners.',
  how: 'press <b>Pick</b> on one option, answer the client theme question near the end, add your words, then press <b>Copy answer</b>.',
  status: '<b>Already decided (not asked again):</b> the mood order, precise first, then warm and human, then confident. You said: “I like the precise for the button shape and the code like text.” (7 Dec 2026)',
  before: `<section class="strip" aria-labelledby="strip-h"><h2 id="strip-h">Side by side</h2><p class="note">A button at double size, then a button and a field at real size.</p><div class="strip-grid">${cornerOptions.map((o) => `<div style="--r-ctl:${o.px}px"><span><span class="code">${o.id}</span>${o.px}px</span><button class="gf-btn big" type="button">Save</button><button class="gf-btn" type="button">Save entry</button><input class="gf-input" value="Release notes" aria-label="Sample field, ${o.px}px" autocomplete="off"></div>`).join('')}</div></section>
`,
  options: cornerOptions,
  sample: (o) => `<div class="cs" style="--r-ctl:${o.px}px">${cornerButtons}${cornerFields()}${cornerTags}${cornerDialog}${cornerCard}</div>`,
  optionExtra: (o) => `
  <div class="panel client" data-theme="espresso"><span class="mode">Client theme: Espresso, ${o.px}px (light only)</span><div class="cs" style="--r-ctl:${o.px}px">${cornerButtons}${cornerFields()}</div></div>`,
  extraCss: cornerCss,
  ask: [{ id: 'client', label: 'Client themes' }],
  answerExtra: `<fieldset class="ask"><legend>Should client themes (Espresso, Ivory, Onyx) keep 10px?</legend>
  <p class="note">Following is a one-value change. Keeping 10px means each theme needs its own corner setting, which is a bigger change: it would be written up on #65 for you to approve first.</p>
  <label><input type="radio" name="q-client" value="Follow the new corner"> No, they follow the new corner</label>
  <label><input type="radio" name="q-client" value="Keep 10px"> Yes, keep 10px</label>
  <label><input type="radio" name="q-client" value="Unsure"> Unsure</label></fieldset>`,
});
console.log('corners ok');

// ---------- 8. Forest band in dark mode (GemsForge/ui#64) ----------
// GemsForge dark --dark is nearly the page colour. Every sample uses the real component rules, copied from
// packages/tokens/components/components.css, with only --dark and --dark-hover overridden on the panel.
const componentRules = (names) => {
  const wanted = new RegExp(`\\.gf-(${names.join('|')})(?![a-z])`);
  const rules = [...componentsCss.matchAll(/^  (?=\.)([^@{}]+)\{[^{}]*\}/gm)].filter((m) => wanted.test(m[1])).map((m) => m[0]);
  if (!rules.length) throw new Error('No component rules found in components.css');
  return rules.join('\n');
};
const darkMode = JSON.parse(readFileSync(join(root, 'packages', 'tokens', 'tokens', 'themes', 'gemsforge.json'), 'utf8')).modes.dark;
const darkBandCss = `
/* Copied from components.css */
${componentRules(['card', 'inverse', 'banner', 'btn', 'dialog'])}
/* Sample frame */
.d{font:var(--fs-body)/var(--lh-body) var(--font-body);background:var(--bg);color:var(--ink);margin-top:var(--space-4)}
.d *{box-sizing:border-box}
.d h3,.d h4{margin:0}
.d p{margin:0}
.d-head{display:flex;justify-content:space-between;align-items:center;gap:var(--space-3);padding:var(--space-3) var(--space-5);background:var(--surface);border-bottom:1px solid var(--line);font-size:var(--fs-small)}
.d-brand{display:flex;align-items:center;gap:var(--space-2);font-weight:800;color:var(--heading)}
.d-cols{display:grid;grid-template-columns:170px minmax(0,1fr)}
.d-nav{display:grid;align-content:start;gap:var(--space-1);padding:var(--space-4) var(--space-3);border-right:1px solid var(--line);font-size:var(--fs-small);font-weight:600}
.d-nav span{padding:var(--space-2) var(--space-3);border:1px solid transparent;border-radius:var(--r-ctl)}
.d-nav .cur{background:var(--tint);border-color:var(--tint-line);color:var(--accent-text)}
.d .gf-banner--band{padding:var(--space-7) var(--space-5)}
.d-main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-4);padding:var(--space-5)}
.d-main .gf-card,.d-inv{display:grid;gap:var(--space-2);align-content:start}
.d-inv{grid-column:1/-1;border-radius:var(--r-card);padding:var(--space-5)}
.d-row{display:flex;flex-wrap:wrap;gap:var(--space-3);align-items:center;margin-top:var(--space-2)}
.d .ring{outline:var(--focus-width) solid var(--focus-on-dark);outline-offset:var(--focus-offset)}
.d-scrim{position:relative;grid-column:1/-1;border:1px solid var(--line);border-radius:var(--r-card);overflow:hidden;padding:var(--space-5);background:linear-gradient(color-mix(in srgb,var(--dark) 80%,transparent),color-mix(in srgb,var(--dark) 80%,transparent)),var(--bg)}
.d-scrim .gf-dialog{position:static;max-height:none;overflow:visible;margin:0 auto;animation:none}
.d-cap{grid-column:1/-1;font-size:var(--fs-caption);color:var(--muted)}
.noedge .gf-banner--band{border-bottom:0}
.topedge :is(.gf-banner--band,.gf-card--featured:not(.gf-banner),.d-inv){box-shadow:inset 0 4px 0 var(--accent)}
.ratios{width:100%;border-collapse:collapse;margin-top:var(--space-4);font-size:var(--fs-small)}
.ratios caption{text-align:left;font-weight:700;color:var(--heading);padding-bottom:var(--space-2)}
.ratios th,.ratios td{text-align:left;padding:var(--space-2) var(--space-2) var(--space-2) 0;border-bottom:1px solid var(--line);font-weight:400}
.ratios thead th{color:var(--muted);font-size:var(--fs-caption)}
.ratios code{white-space:nowrap}
.ratios td{font-family:var(--font-code);white-space:nowrap}
.sw{display:inline-block;width:14px;height:14px;border-radius:4px;border:1px solid var(--line-strong);vertical-align:-2px;margin-right:var(--space-1)}
@media (max-width:700px){.opt{padding:var(--space-3)}.d-cols,.d-main{grid-template-columns:minmax(0,1fr)}.d-nav{display:none}.d-main{padding:var(--space-4)}}
`;
const darkBandSample = (o) => `<div class="panel d ${o.look}" data-theme="gemsforge" data-mode="dark" style="--dark:${o.dark};--dark-hover:${o.hover}"><span class="mode">Dark mode</span>
  <div class="d-head"><span class="d-brand"><span class="mark" aria-hidden="true" style="width:14px;height:18px"></span>Product name</span><span>Account</span></div>
  <div class="d-cols"><div class="d-nav" aria-hidden="true"><span>Home</span><span class="cur">Items</span><span>Settings</span></div>
  <div>
    <div class="gf-card gf-card--featured gf-banner gf-banner--band"><div class="gf-banner__text"><p class="gf-banner__kicker"><span class="mark" aria-hidden="true" style="width:11px;height:14px"></span>Workspace</p><h3 class="gf-banner__title">Items</h3><p class="gf-banner__lead">Everything in one list, newest first.</p></div><div class="gf-banner__actions"><span class="gf-btn">New item</span></div></div>
    <div class="d-main">
      <div class="gf-card gf-card--featured"><h4>Featured card</h4><p>The one card that leads the screen.</p><div class="d-row"><span class="gf-btn gf-btn--ghost ring">Focused button</span></div></div>
      <div class="gf-card"><h4>Ordinary card</h4><p>For comparison: this surface doesn’t change.</p><div class="d-row"><span class="gf-btn gf-btn--dark">Dark button</span></div></div>
      <div class="gf-inverse d-inv"><h4>Inverse block</h4><p>Footers and call-to-action areas use this surface.</p><div class="d-row"><span class="gf-btn">Book a call</span><span class="gf-btn gf-btn--ghost">See our work</span></div></div>
      <p class="d-cap">Behind an open dialog, the page is covered with the same colour at 80%:</p>
      <div class="d-scrim"><div class="gf-dialog gf-dialog--sm"><div class="gf-dialog__inner"><h4 class="gf-dialog__title">Remove this item?</h4><p class="gf-dialog__description">You can add it again later.</p><div class="gf-dialog__actions"><span class="gf-btn gf-btn--secondary">Keep it</span><span class="gf-btn">Remove</span></div></div></div></div>
    </div>
  </div></div>
</div>`;
const darkBandRatios = (o) => {
  const row = (label, a, b, min) => {
    const ratio = contrast(a, b);
    return `<tr><th scope="row">${label}</th><td>${(Math.floor(ratio * 100) / 100).toFixed(2)}:1</td><td>${min ? `${min}:1 ${ratio >= min ? 'Pass' : 'Fail'}` : 'no minimum'}</td></tr>`;
  };
  return `<table class="ratios"><caption><span class="sw" style="background:${o.dark}"></span><code>--dark ${o.dark}</code> · <span class="sw" style="background:${o.hover}"></span><code>--dark-hover ${o.hover}</code></caption><thead><tr><th scope="col">Pair</th><th scope="col">Contrast</th><th scope="col">AA needs</th></tr></thead><tbody>
${row('Band against the page', o.dark, darkMode.bg)}
${row('Title and light button (<code>--on-dark</code>)', darkMode['on-dark'], o.dark, 4.5)}
${row('Supporting text (<code>--on-dark-muted</code>)', darkMode['on-dark-muted'], o.dark, 4.5)}
${row('Focus ring (<code>--focus-on-dark</code>)', darkMode['focus-on-dark'], o.dark, 3)}
${row('Dark button on hover (<code>--on-dark</code> on <code>--dark-hover</code>)', darkMode['on-dark'], o.hover, 4.5)}
</tbody></table>`;
};
page({
  issue: 64,
  file: 'picker-dark-band.html',
  title: 'Forest band in dark mode',
  search: 'A design picker comparing five ways to make the GemsForge forest band visible in dark mode. Each option shows a page header band, a featured card, an inverse block and a dialog on the same dark screen, with a contrast table. The reader picks one, writes a few words and copies the answer.',
  h1: 'How should the forest band stand out in dark mode?',
  intro: 'In dark mode the band is almost the same colour as the page, so only a thin line marks where it ends. D0 is today’s version, for comparison; D1–D4 are the options. The band, featured cards, inverse blocks, dark buttons and the cover over the page behind dialogs share one colour, so they all change together. Light mode stays exactly as it is.',
  how: 'press <b>Pick</b> on one option, then add a few words about why, or what you’d change.',
  status: '<b>Already decided (not asked again):</b> the forest band is your first signature (S3), in the B4 layout: a small label with the gem, a large Georgia title and a light button. Every option keeps that layout. Only the dark-mode colour or edge is open.',
  options: [
    { id: 'D0', name: 'As it is now (for comparison)', dark: darkMode.dark, hover: darkMode['dark-hover'], look: '', note: '<b>Nearly black, with a thin line below.</b> The band sinks into the page.' },
    { id: 'D1', name: 'Deep forest', dark: '#1f3d27', hover: '#2a4f34', look: 'noedge', note: '<b>A dark, clearly green band, lighter than the page.</b> It reads as forest without glowing, and the thin line goes. The page behind dialogs turns dark green, slightly lighter than today instead of darker.' },
    { id: 'D2', name: 'Bold forest', dark: '#2f5535', hover: '#3a6641', look: 'noedge', note: '<b>Close to your brand forest.</b> The strongest signature and the most colour on screen; featured cards and inverse blocks become just as loud. Supporting text passes with the least room to spare, and the page behind dialogs turns green instead of darker.' },
    { id: 'D3', name: 'Lifted green-black', dark: '#34433a', hover: '#405146', look: 'noedge', note: '<b>The light-mode band’s green-black, raised to a soft grey-green.</b> Calm and neutral, closest in character to light mode, but less recognisably forest. The page behind dialogs turns grey-green, lighter than today instead of darker.' },
    { id: 'D4', name: 'Same colour, forest top edge', dark: darkMode.dark, hover: darkMode['dark-hover'], look: 'topedge', note: '<b>Nothing changes colour; a light forest line runs along the top.</b> The line marks the band, card and block, and the thin line below stays. Dialogs stay as dark as today. This one changes the component styles instead of the colour, so #64 would need a slightly wider scope.' },
  ],
  panels: (o) => darkBandSample(o) + darkBandRatios(o),
  extraCss: darkBandCss,
});
console.log('dark band ok');
