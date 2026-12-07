# Font roles

GemsForge uses one font system in apps, documents, videos and graphics. The roles come from the brand kit: Georgia for display, the Avenir Next stack for interface and body text, and the system monospace for code. Tokens carry the stacks (`tokens/scales.json`, `font`); this page maps each role to every platform we publish on, records the licences, and explains setup.

## Roles

| Role | Token | Stack (exactly as in the tokens) | Weights | Use |
|---|---|---|---|---|
| Display | `--font-serif` | `Georgia, 'Times New Roman', serif` | 400, 700 | Hero titles, large headings, pull quotes. Not for running text or controls |
| Body | `--font-sans` | `'Avenir Next', Avenir, Figtree, 'Segoe UI', system-ui, sans-serif` | 400 body, 600 titles, 700 strong | Interface text, body copy, labels, buttons |
| Code | `--font-mono` | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | 400 | Code, keys, IDs, tabular figures where alignment matters |

Sizes, weights and line heights are the `--fs-*`, `--fw-*` and `--lh-*` scales in [tokens.md](tokens.md).

### The one exception: a product's heading font

A product theme may set **only** its heading font (`fonts.heading` in its theme file, emitted as `--font-heading`). Headings fall back to the inherited font when a theme sets none. Nothing else may change: body and code stay on the stacks above, and the GemsForge brand theme never overrides them.

| Product | Heading font | Licence | Rule |
|---|---|---|---|
| Aura Logbook (Prism Garden themes) | Cormorant Garamond, falling back to Georgia | SIL Open Font License 1.1 | Headings only (`--font-heading`); body and code stay on the shared stacks |

A new override needs an owner decision recorded through the `design-brief` skill, and its font must have a licence that covers every platform in the map below.

## Platform map

"Installed" means the platform ships the font, so nothing is downloaded or embedded. "Free fallback" fonts are open-licence fonts we can install, upload, bundle and embed anywhere.

| Platform | Display | Body | Code | Fallback when the brand font is missing |
|---|---|---|---|---|
| Web | Georgia (installed on Windows, macOS, iOS) | Avenir Next (installed on macOS, iOS) | `ui-monospace` (SF Mono on Apple), Menlo, Consolas | Body: Figtree, then Segoe UI (Windows) or `system-ui` (Roboto on Android). Display: Times New Roman, then the platform serif (Noto Serif on Android) |
| iOS | Georgia (installed) | Avenir Next (installed) | System monospaced font | None needed |
| Android | Gelasio (bundled) | Figtree (bundled) | `Typeface.MONOSPACE` | Georgia and Avenir Next are not on Android; bundle the free fallbacks |
| Apple apps (Pages, Keynote, Numbers) | Georgia (installed) | Avenir Next (installed) | Menlo or SF Mono | Export PDF before sharing outside Apple devices |
| Google Workspace (Docs, Slides, Sheets) | Georgia (in the default font menu) | Figtree (via *More fonts*) | Source Code Pro (via *More fonts*) | Avenir Next is not in Google's font catalogue, so Figtree is the body font here |
| Canva | Gelasio | Figtree | Source Code Pro | Use the free fallbacks; do not upload Apple- or Microsoft-supplied font files |
| CapCut | Georgia if offered, else Gelasio | Figtree | Source Code Pro | Upload the free fallbacks where the built-in list lacks them |
| Word and PDF | Georgia (installed with Windows and macOS) | Avenir Next on a Mac; Figtree for documents shared with Windows users | Consolas (Windows) or Menlo (Mac) | Embed Figtree when saving, or export PDF |

### Free fallback fonts

| Brand font | Free fallback | Why this one |
|---|---|---|
| Avenir Next | Figtree | Already in the `--font-sans` stack; a geometric sans with similar proportions |
| Georgia | Gelasio | Designed to match Georgia's metrics, so text reflows the least |
| System monospace | Source Code Pro | Wide platform availability through Google Fonts |

Gelasio and Source Code Pro are not in the token stacks today. Adding them to `--font-serif` or `--font-mono` would change the web look on Android and Linux, so it needs an owner decision first.

## Licences

| Font | Owner | How we get it | What the licence lets us do | Source checked |
|---|---|---|---|---|
| Georgia | Microsoft (designed by Matthew Carter) | Installed with Windows, macOS and iOS; not sold separately by Microsoft | Use as an installed font on every platform that ships it, including web pages that name it in CSS. Microsoft-supplied fonts usually allow *editable embedding* in documents and PDFs. Not licensed for bundling in our own apps, self-hosting as a web font or uploading to Canva or CapCut | Microsoft Typography font list and font FAQ (via search results) |
| Avenir Next, Avenir | Linotype / Monotype (designed by Adrian Frutiger and Akira Kobayashi) | Installed with macOS and iOS | Use as an installed font on Apple devices, including web pages that name it in CSS. Apple's licence does not clearly allow web self-hosting, app bundling or uploads; treat those as **not allowed** unless we buy a licence (Monotype, or Adobe Fonts for web) | Apple macOS font lists (via search results); licence terms **not verified** |
| Figtree | The Figtree Project Authors (Erik Kennedy) | Google Fonts | SIL Open Font License 1.1: free for commercial use; may be self-hosted, bundled in apps, embedded in documents and uploaded to design tools | Google Fonts and Fontsource listings (via search results) |
| Gelasio | Eben Sorkin | Google Fonts | SIL Open Font License 1.1 (same rights as Figtree) | **Not verified** |
| Source Code Pro | Adobe | Google Fonts, GitHub | SIL Open Font License 1.1 (same rights as Figtree) | **Not verified** |
| Cormorant Garamond | Christian Thalmann | Google Fonts | SIL Open Font License 1.1 (same rights as Figtree) | **Not verified** |
| SF Mono, Menlo | Apple | Installed with macOS and iOS | Use as installed fonts only (reached through `ui-monospace` and `Menlo` in CSS). Apple's SF font licence limits the downloadable files to Apple-platform mock-ups | Apple developer fonts page (via search results) |
| Consolas, Segoe UI, Times New Roman | Microsoft (Times New Roman: Monotype, licensed to Microsoft) | Installed with Windows and Office | Use as installed fonts; same embedding rules as Georgia | Microsoft font FAQ (via search results) |

Never commit font files from Windows, macOS or iOS to a repository, and never upload them to a web host or design tool. Only open-licence fonts (OFL) may be self-hosted, bundled or uploaded.

## Setup

### Web

1. Use the tokens: `font-family: var(--font-sans)`, `var(--font-serif)`, `var(--font-mono)`. Do not write font names in product CSS.
2. For the same look on Windows, Android and Linux, self-host Figtree (`woff2` from Google Fonts or `@fontsource/figtree`) with `font-display: swap`. Apple devices keep Avenir Next because it comes first in the stack.
3. Do not load Avenir Next or Georgia as web fonts.

### iOS

- SwiftUI: `.font(.custom("AvenirNext-Regular", size: 17))` and `.font(.custom("Georgia", size: 28))`; code uses `.font(.system(.body, design: .monospaced))`.
- Use `relativeTo:` (for example `.custom("AvenirNext-Regular", size: 17, relativeTo: .body)`) so Dynamic Type still scales the text.

### Android

1. Download Figtree and Gelasio from Google Fonts and add them under `res/font/`, or use downloadable Google Fonts in Android Studio.
2. Set Figtree as the app's body font and Gelasio for display; code uses `Typeface.MONOSPACE` (Compose: `FontFamily.Monospace`).
3. Keep sizes in `sp` so the system font size setting still applies.

### Apple apps (Pages, Keynote, Numbers)

Pick Avenir Next and Georgia from the font menu; both are installed. Save the choices as a template's paragraph styles. Export PDF for anyone not on an Apple device.

### Google Workspace

1. In Docs or Slides, open the font menu, choose *More fonts*, and add Figtree and Source Code Pro. Georgia is already in the menu.
2. In Docs, set Figtree for normal text and Georgia for titles and headings, then choose *Format → Paragraph styles → Options → Save as my default styles*.
3. In Slides, open *Slide → Edit theme* (the theme builder), and set Georgia on the title placeholders and Figtree on the body placeholders of the master and its layouts.
4. Sheets has no paragraph styles; set Figtree as the default font under *Format → Theme* when a sheet is shared as a deliverable.

### Canva

1. Search the font list for Figtree, Gelasio and Source Code Pro.
2. If one is missing, a Canva Pro, Teams, Business, Education or Nonprofits account can upload it under *Brand → Brand Kit → Fonts* (`.otf`, `.ttf` or `.woff`). Upload only the OFL files.
3. Set the Brand Kit's title font to Gelasio and body font to Figtree.

### CapCut

1. In the text panel, search for Georgia and Figtree.
2. If one is missing, the desktop app can import a font file; import only the OFL fonts (Figtree, Gelasio).

### Word and PDF

1. On a Mac, use Avenir Next for body text and Georgia for headings. For documents that Windows users will edit, install Figtree and use it for body text instead.
2. When a document uses Figtree, turn on font embedding (Windows Word: *File → Options → Save → Embed fonts in the file*).
3. For PDFs, export from Word, Pages or Google Docs; the fonts used are embedded in the PDF.

## Not verified

These facts come from secondary sources and were not checked against the vendors' own pages. Check them before relying on them for a client deliverable:

- The licence terms of Avenir Next as supplied with macOS and iOS, and its embedding flag. Until confirmed, treat web self-hosting, app bundling and uploads as not allowed.
- The OFL licence of Gelasio, Source Code Pro and Cormorant Garamond (check the `OFL.txt` shipped with each download), and Gelasio's metric match with Georgia.
- Whether Canva's built-in library includes Figtree, Gelasio, Source Code Pro and Georgia today.
- Which fonts CapCut offers today (CapCut's own article says the desktop editor includes Georgia), and the current import steps.
- Georgia's embedding flag in the copies shipped with current Windows and macOS.
