// The emails: the owner's HTML is unsafe until it is cleaned, and every email gets the company look.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEmail, cleanHtml, editableEmail, lookDetails } from '../dist/email.js';

const LOOK = {
  name: 'Example & Co', logo: { src: 'https://example.com/logo.png', width: 32 }, colors: { band: '#1f3d36', accent: '#1f5c4d', page: '#eef2ef' }, font: 'Georgia, serif',
  contact: { name: 'Robin Example', title: 'Owner', phone: '(555) 010-0199', email: 'hello@example.com', website: 'https://example.com/' },
};
const known = (entries = {}) => ({ known: new Map(Object.entries({ first_name: 'Ada', ...entries })) });
const build = (source, details = known(), look = LOOK) => buildEmail({ subject: '', ownSubject: 'Re: Hello', body: '', format: 'html', ...source }, look, details);

test('an email is bare when nothing is around its words', () => {
  const bare = (look, format = 'text') => build({ body: 'x', format }, known(), look).bare;
  assert.deepEqual([bare(null), bare(null, 'html'), bare({ name: 'A', design: ' {{message}} ' })], [true, true, true]);
  assert.deepEqual([bare({ name: 'A' }), bare({ ...LOOK, design: '<div>{{message}}</div>' }), bare(null, 'page')], [false, false, false], 'a whole page brings its own look');
});

test('code that could run or load something is taken out', () => {
  const attacks = [
    '<script>alert(1)</script>', '<SCRIPT SRC=//evil.example/x.js></SCRIPT>', '<img src=x onerror=alert(1)>', '<svg onload=alert(1)><script>alert(1)</script></svg>',
    '<iframe src="https://evil.example"></iframe>', '<object data="x"></object>', '<embed src="x">', '<base href="https://evil.example/">', '<link rel=stylesheet href="https://evil.example/x.css">',
    '<style>@import "https://evil.example/x.css"</style>', '<meta http-equiv=refresh content="0;url=https://evil.example">', '<form action="https://evil.example"><input name=q><button>Go</button></form>',
    '<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>', '<noscript><p title="</noscript><img src=x onerror=alert(1)>">', '<template><script>alert(1)</script></template>',
    '<a href="https://example.com" onclick="alert(1)">x</a>', '<div onmouseover=alert(1)>x</div>', '<img srcset="https://evil.example/x.png 1x" src="https://example.com/a.png">', '<table background="https://evil.example/x.png"></table>',
    '<p style="background:url(https://evil.example/x.png)">x</p>', '<p style="width:expression(alert(1))">x</p>', '<p style="background-image:image-set(\'https://evil.example/x\' 1x)">x</p>', '<p style="position:fixed;top:0">x</p>',
    '<p style="color:red\\3b background:u\\72l(//evil.example)">x</p>', '<!--<script>alert(1)</script>-->', '<x-y onfocus=alert(1) autofocus tabindex=1>x</x-y>', '<textarea></textarea><script>alert(1)</script>',
  ];
  for (const attack of attacks) {
    for (const html of [cleanHtml(attack).content, build({ body: attack }).html, build({ body: attack, format: 'page' }).html, build({ body: 'x' }, known(), { ...LOOK, design: `<div>{{message}}</div>${attack}` }).html, ...['html', 'page'].map((format) => editableEmail({ body: attack, format }, LOOK, known()))]) {
      assert.doesNotMatch(html, /<(?:script|svg|iframe|object|embed|base|link|style|form|input|button|math|noscript|template|textarea|x-y)\b|\son\w+=|evil\.example|expression|position|http-equiv/i, attack);
    }
  }
  assert.deepEqual(cleanHtml('<script>1</script><p onclick="x">Hi</p>').removed.sort(), ['onclick', 'script']);
  assert.deepEqual(cleanHtml('<html><head><meta charset="utf-8"><title>T</title></head><body><p>Hi</p></body></html>').removed, [], 'what every email has is not a warning');
  assert.doesNotThrow(() => cleanHtml('<div>'.repeat(5000)));
});

test('links and images only lead to safe addresses', () => {
  for (const href of ['javascript:alert(1)', ' JaVaScRiPt:alert(1)', 'java\nscript:alert(1)', '&#106;avascript:alert(1)', '\u0001javascript:alert(1)', 'data:text/html,<script>', 'vbscript:x', 'file:///etc/passwd', '//evil.example', '/admin', 'blob:x']) {
    const { content, removed } = cleanHtml(`<a href="${href}">x</a>`);
    assert.equal(content, '<a>x</a>', href);
    assert.deepEqual(removed, ['href']);
  }
  for (const href of ['https://example.com/?a=1&amp;b=2', 'http://example.com', 'mailto:a@example.com', 'tel:+15550100']) assert.equal(cleanHtml(`<a href="${href}">x</a>`).content, `<a href="${href}">x</a>`);
  for (const src of ['http://example.com/a.png', 'data:image/svg+xml,x', 'javascript:x']) assert.doesNotMatch(cleanHtml(`<img src="${src}">`).content, /src/);
  assert.match(cleanHtml('<img src="cid:logo" alt="Logo">').content, /src="cid:logo" alt="Logo"/);
});

test('ordinary email HTML is kept', () => {
  const html = '<table width="100%" cellpadding="0"><tbody><tr><td align="center" style="padding:10px;background:linear-gradient(#ffffff, #eeeeee)"><strong>Hi</strong><br><em>there</em></td></tr></tbody></table>';
  assert.equal(cleanHtml(html).content, html);
  assert.equal(cleanHtml('<h2>Prices</h2><ul><li>Small</li><li>Large</li></ul><p><a href="https://example.com/a">See more</a></p>').text, 'Prices\n\nSmall\n\nLarge\n\nSee more (example.com/a)'.replace('(example.com/a)', '(https://example.com/a)'));
});

test('a detail can never become markup, a link of its own or a style that loads something', () => {
  const nasty = '"><script>alert(1)</script><img src=x onerror=alert(1)>';
  for (const format of ['text', 'html', 'page']) {
    const { html } = build({ body: '<p title="{{note}}" style="color:{{note}}">{{note}}</p><a href="https://example.com/?q={{note}}">x</a>', format }, known({ note: nasty }));
    assert.doesNotMatch(html, /<script|<img src=x/);
  }
  assert.match(build({ body: '<a href="https://example.com/{{note}}">x</a>' }, known({ note: '../a b"&' })).html, /href="https:\/\/example\.com\/\.\.%2Fa%20b%22%26"/);
  assert.doesNotMatch(build({ body: '<a href="{{link}}">x</a>' }, known({ link: 'javascript:alert(1)' })).html, /javascript/);
  assert.match(build({ body: '<a href="{{link}}">x</a>' }, known({ link: 'https://example.com/a' })).html, /href="https:\/\/example\.com\/a"/);
  assert.equal(build({ body: 'Hi {{first_name}}', format: 'text' }, known({ first_name: '{{phone}}', phone: 'secret' })).text, 'Hi {{phone}}', 'a value is not filled in again');
});

test('missing details are asked for by name, and optional ones may stay empty', () => {
  const source = { subject: 'About {{topic}}', body: 'Hi {{First_Name}}, see you {{visit_day}}.{{note?}}', format: 'text' };
  const email = build(source);
  assert.deepEqual(email.fields, [{ name: 'topic', required: true }, { name: 'visit_day', required: true }, { name: 'note', required: false }]);
  assert.deepEqual(email.missing, ['topic', 'visit_day']);
  assert.match(email.text, /\[Visit day\]/);
  const given = build(source, { ...known(), given: new Map([['visit_day', 'Monday'], ['topic', 'signs'], ['first_name', 'Mallory']]) });
  assert.deepEqual([given.subject, given.text, given.missing], ['About signs', 'Hi Ada, see you Monday.', []], 'what the site knows can not be replaced');
  assert.equal(build({ body: 'Use {{braces}}', format: 'text', typed: true }).text, 'Use {{braces}}', 'typed words are left alone');
});

test('every email gets the company look, readable whatever its colors', () => {
  for (const format of ['text', 'html']) {
    const { html, plain } = build({ body: 'Hello', format });
    for (const part of ['Example &amp; Co', 'https://example.com/logo.png', '#1f3d36', '#eef2ef', 'Georgia, serif', 'Robin Example', 'tel:5550100199', 'mailto:hello@example.com', 'Hello']) assert.ok(html.includes(part), part);
    assert.match(plain, /^Hello\n\nRobin Example\nOwner\nExample & Co\n/);
  }
  const page = build({ body: '<p>Mine</p>', format: 'page' });
  assert.doesNotMatch(page.html, /Robin/, 'a whole design of its own is left as it is');
  assert.match(build({ body: 'x' }, known(), { ...LOOK, colors: { band: '#ffee99', accent: '#ffff00' } }).html, /background:#ffee99;color:#000000/);
  assert.doesNotMatch(build({ body: 'x' }, known(), { ...LOOK, colors: { accent: '#ffff00' } }).html, /<a [^>]*color:#ffff00/, 'a link too pale to read is dark instead');
  const hostile = build({ body: 'x' }, known(), { name: '<b>x</b>', logo: { src: 'javascript:x' }, colors: { band: 'red;} x' }, font: 'x;background:url(//evil.example)', contact: { website: 'javascript:alert(1)' } });
  assert.doesNotMatch(hostile.html, /<b>|evil\.example|red;}|href="javascript/);
  assert.match(build({ body: '<Hello>', format: 'text' }, known(), null).html, /&lt;Hello&gt;/, 'without a look, it is plain');
});

test('links in the words match the links in the contact details', () => {
  const link = (body, look, format = 'html') => /<a [^>]*href="https:\/\/example\.com\/a"[^>]*>/.exec(build({ body, format }, known(), look).html)[0];
  const plainLink = '<p><a href="https://example.com/a">x</a></p>';
  assert.equal(link(plainLink), '<a href="https://example.com/a" style="color:#1f5c4d">');
  assert.equal(link('<a style="font-weight:bold" href="https://example.com/a">x</a>'), '<a style="color:#1f5c4d;font-weight:bold" href="https://example.com/a">');
  for (const own of ['color:#aa0000', 'font-size:18px;color:#aa0000', 'background:#1f5c4d', 'background-color:#1f5c4d']) assert.equal(link(`<a href="https://example.com/a" style="${own}">x</a>`), `<a href="https://example.com/a" style="${own}">`);
  assert.equal(link('<a title=" style=" href="https://example.com/a" style="font-size:9px">x</a>'), '<a title=" style=" href="https://example.com/a" style="color:#1f5c4d;font-size:9px">', 'words that look like an attribute');
  assert.match(link('<a href="https://example.com/a" style="border-color:#aa0000">x</a>'), /style="color:#1f5c4d;border-color/);
  assert.match(link(plainLink, { ...LOOK, colors: { accent: '#ffff00' } }), /color:#222222/, 'too pale to read');
  assert.match(link(plainLink, { ...LOOK, colors: { accent: 'red;} x' } }), /color:#222222"/, 'not a color');
  assert.doesNotMatch(link(plainLink, LOOK, 'page'), /style/, 'a whole design of its own is left as it is');
  assert.doesNotMatch(link(plainLink, null), /style/);
  assert.doesNotMatch(build({ body: '<a href="javascript:alert(1)">x</a><a>y</a>' }).html, /<a style/, 'only real links');
  assert.match(link(plainLink, { ...LOOK, design: '<div>{{message}}</div>' }), /color:#1f5c4d/);
  assert.doesNotMatch(link(plainLink, { ...LOOK, colors: {}, design: '<div>{{message}}</div>' }), /style/, 'a site design that names no accent');
});

test('the color for links is shown while editing, and never written into the template', () => {
  const edit = (format, look = LOOK) => editableEmail({ body: '<a href="https://example.com/a">x</a>', format }, look, known());
  for (const format of ['html', 'text']) assert.match(edit(format), /data-msgr-link="#1f5c4d"/);
  assert.ok(edit('html').includes('<a href="https://example.com/a">x</a>'));
  assert.doesNotMatch(edit('page'), /data-msgr-link/);
  assert.doesNotMatch(edit('html', null), /data-msgr-link/);
});

test('a site can bring its own design', () => {
  const look = { ...LOOK, design: '<body style="background:#fafafa"><div style="padding:9px">{{business_name}}: {{message}}</div></body>' };
  const details = { known: new Map(lookDetails(look)) };
  assert.match(build({ body: '<p>Hi</p>' }, details, look).html, /background:#fafafa.*<div style="padding:9px">Example &amp; Co: <p>Hi<\/p><\/div>/);
  assert.throws(() => build({ body: 'x' }, details, { ...LOOK, design: '<p>No place</p>' }), /\{\{message\}\}/);
});

test('an email to edit marks the owner\'s part and its details, and keeps details inside a tag', () => {
  const html = editableEmail({ body: '<p title="{{note}}">Hi {{first_name}}{{note?}}</p><a href="{{website}}/x">x</a>', format: 'html' }, LOOK, known({ website: 'https://example.com' }));
  assert.match(html, /Example &amp; Co.*<div data-msgr-edit="" data-msgr-link="#1f5c4d">/s);
  assert.ok(html.includes('<span data-msgr-detail="first_name">First name</span><span data-msgr-detail="note?">Note</span>'));
  assert.ok(html.includes('title="" data-msgr-was-title="{{note}}"'));
  assert.ok(html.includes('href="https://example.com/x" data-msgr-was-href="{{website}}/x"'));
  assert.doesNotMatch(editableEmail({ body: '<p data-msgr-detail="x" data-msgr-was-onclick="alert(1)">x</p>', format: 'html' }, LOOK, known()), /was-onclick|<p data/, 'the marks can not be written by hand');
  assert.match(editableEmail({ body: '<b>&{{first_name}}', format: 'text' }, LOOK, known()), /&lt;b&gt;&amp;<span data-msgr-detail="first_name">/);
});

test('a detail still to fill in stands out in the preview, and a filled one does not', () => {
  for (const format of ['text', 'html']) {
    assert.match(build({ body: 'See you {{visit_day}}', format }).html, /See you <mark [^>]*>\[Visit day\]<\/mark>/);
    assert.doesNotMatch(build({ body: 'Hi {{first_name}} {{note?}}', format }).html, /<mark/);
  }
});

test('a detail the site does not know yet is kept when the email is edited, and is not called unsafe', () => {
  const body = '<a href="{{booking_link}}">Book</a><img src="{{logo_url}}"><p style="color:{{shade}}">x</p><a href="javascript:{{x}}">y</a>';
  const html = editableEmail({ body, format: 'html' }, LOOK, { known: new Map() });
  for (const kept of ['data-msgr-was-href="{{booking_link}}"', 'data-msgr-was-src="{{logo_url}}"', 'data-msgr-was-style="color:{{shade}}"']) assert.ok(html.includes(kept), kept);
  assert.doesNotMatch(html, /javascript/);
  assert.deepEqual(build({ body: '<a href="{{booking_link}}">Book</a>' }).removed, []);
  assert.deepEqual(build({ body }).removed, ['href']);
  assert.ok(editableEmail({ body: '<body style="background:{{shade}}"><p>x</p></body>', format: 'page' }, LOOK, known({ shade: '#112233' })).includes('data-msgr-edit="background:{{shade}}"'));
});

test('a design holds the words exactly once, as text', () => {
  for (const design of ['<p>{{message}}</p><p>{{message}}</p>', '<p title="{{message}}">x</p>']) assert.throws(() => build({ body: 'x' }, known(), { ...LOOK, design }), /once/);
});
