# @gemsforge/pdf

**What this is:** a small PDF writer for branded letters and forms. It needs no PDF library and no font files, and a page takes about a millisecond, so it fits in a Cloudflare Worker on the free plan. First built for signed letters on a client site, then shared here (#285).

## What it draws

| Part | What you get |
|---|---|
| **Header, every page** | Logo, business name, heavy title, subtitle and a thick rule |
| **`grid`** | Rows of boxes, each with a small label. `signature: true` sets the value larger and slanted |
| **`section`** | A numbered heading and its paragraphs. With `initials` it is framed, with those boxes along the bottom |
| **`note`** | Small print, with an optional heading |
| **Footer, every page** | Business and title, "Page 1 of 2", and your own line, such as a fingerprint |

**Pages:** they break by themselves. The size is US Letter.

## Use

**Example:** a Worker route that answers with a PDF.

```js
import { pdfCanShow, pdfLogo, renderPdf } from '@gemsforge/pdf';

const words = [title, business, clientName, terms];
if (!words.every(pdfCanShow)) return new Response('This can’t be made into a PDF.', { status: 422 });

const file = renderPdf({
  title,                                   // 'Sample Agreement'
  business,                                // 'Sample Studio'
  subtitle: 'Signed January 5, 2026',
  footer: `Fingerprint: ${hash}`,
  colors: { accent: '#7a1f3d' },           // the site's own; see below
  logo: pdfLogo(await logoFile.arrayBuffer()),
  blocks: [
    { kind: 'grid', rows: [[{ label: 'Client', value: clientName }, { label: 'Fee', value: '$100' }]] },
    { kind: 'section', number: 1, heading: 'Terms', paragraphs: [terms], initials: [{ label: 'Client initials', value: 'JS' }] },
    { kind: 'grid', widths: [0.62, 0.38], rows: [[{ label: 'Client signature', value: clientName, signature: true }, { label: 'Date signed', value: 'January 5, 2026' }]] },
  ],
});
return new Response(file, { headers: { 'content-type': 'application/pdf' } });
```

## Rules

- **Colors belong to the site.** `ink` is text and lines, `accent` is the business name and labels, `muted` is small print. Write each as `#rrggbb`; anything else throws. Any you leave out are black and gray, so no site gets another's brand.
- **Check the words first.** The built-in fonts cover Western European letters only. `pdfCanShow` says whether every character will print, and `pdfMissing` lists the ones that won't. `renderPdf` prints `?` for those, which would misspell a name, so don't make the file when the check fails.
- **Keep the subtitle and footer short.** Each is one line and isn't wrapped. Everything else is.
- **Old files stay the same.** A site may make a saved letter's PDF again years later. A test holds the exact bytes of a sample file, so a change to the look is always on purpose and is named in the changelog.

## The logo

**What it takes:** `pdfLogo` takes a small color JPEG: up to 200 KB and 1000 pixels a side. It returns `null` for anything else, and the header is then text only.

**Making one:** do it in the browser when the logo is uploaded, because unpacking a full picture takes a Worker too long. Draw it on a white canvas at most 400 pixels a side, then call `canvas.toBlob(done, 'image/jpeg', 0.95)`. White matters: a JPEG has no see-through parts.

## What stays in the site

**Not in the package:** the wording, the saved records, signing, email, sign-in, and where the logo is stored.
