// A small PDF writer for letters and forms on US Letter pages, in the look of a printed form: a header with the logo,
// a heavy title and a thick rule on every page, numbered sections, and boxes with small colored labels.
// It uses the Helvetica fonts every PDF reader has, so there is no library or font file to load, and it runs in
// about a millisecond, well inside a Cloudflare Worker's CPU limit. Those fonts cover Western European letters only.

const PAGE = { width: 612, height: 792, margin: 44, top: 34, bottom: 66 } as const;
const INNER = PAGE.width - PAGE.margin * 2;

/** Character widths for codes 32 to 255 (Windows-1252), in thousandths of the font size. */
const EXTRA = [128, 130, 132, 133, 134, 135, 138, 140, 142, 145, 146, 147, 148, 149, 150, 151, 153, 154, 156, 158, 159];
const EXTRA_CHARS = '€‚„…†‡ŠŒŽ‘’“”•–—™šœžŸ';
const ASCII = {
  regular: [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584],
  bold: [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584],
};
const LATIN = {
  regular: [278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500],
  bold: [278, 333, 556, 556, 556, 556, 280, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 611, 556, 278, 333, 333, 365, 556, 834, 834, 834, 611, 722, 722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556, 556, 556, 889, 556, 556, 556, 556, 556, 278, 278, 278, 278, 611, 611, 611, 611, 611, 611, 611, 584, 611, 611, 611, 611, 611, 556, 611, 556],
};
const EXTRA_WIDTHS = {
  regular: [556, 222, 333, 1000, 556, 556, 667, 1000, 611, 222, 222, 333, 333, 350, 556, 1000, 1000, 500, 944, 500, 667],
  bold: [556, 278, 500, 1000, 556, 556, 667, 1000, 611, 278, 278, 500, 500, 350, 556, 1000, 1000, 556, 944, 500, 667],
};
type Weight = keyof typeof ASCII;

function widthOf(code: number, weight: Weight): number {
  if (code < 127) return ASCII[weight][code - 32] ?? 0;
  if (code >= 160) return LATIN[weight][code - 160] ?? 0;
  return EXTRA_WIDTHS[weight][EXTRA.indexOf(code)] ?? 0;
}

/** The character's code in the PDF's fonts, or undefined when they don't have it. */
function codeOf(ch: string): number | undefined {
  const cp = ch.codePointAt(0) ?? 0;
  if ((cp >= 32 && cp < 127) || (cp >= 160 && cp <= 255)) return cp;
  return EXTRA[EXTRA_CHARS.indexOf(ch)];
}

/** The characters the fonts don't have, each once. */
export const pdfMissing = (text: string): string[] => [...new Set(text.normalize('NFC'))].filter((ch) => !/\s/.test(ch) && codeOf(ch) === undefined);
/** True when every character can be shown exactly. Otherwise no PDF is made: a changed name would be a wrong record. */
export const pdfCanShow = (text: string): boolean => !pdfMissing(text).length;

/** A picture ready to embed: a color JPEG, as hex (`pdfLogo` reads one). */
export interface PdfImage { width: number; height: number; data: string }

export interface PdfCell { label: string; value: string; /** Set larger and slanted, for a typed signature. */ signature?: boolean }

export type PdfBlock =
  /** Boxes in rows. `widths` are shares of the page width for rows of two. */
  | { kind: 'grid'; rows: PdfCell[][]; widths?: [number, number] }
  /** A numbered section. With `initials` it is framed, with those boxes along the bottom. */
  | { kind: 'section'; number: number; heading: string; paragraphs: string[]; initials?: PdfCell[] }
  /** Small print, kept together. */
  | { kind: 'note'; heading?: string; lines: string[] };

/** The three colors of a document, each written `#rrggbb`. */
export interface PdfColors {
  /** Text, rules and boxes. */
  ink: string;
  /** The business name, the small labels and note headings. */
  accent: string;
  /** The subtitle, small print and page footers. */
  muted: string;
}

export interface PdfDocument {
  title: string;
  business: string;
  subtitle: string;
  logo?: PdfImage | null;
  blocks: PdfBlock[];
  /** Second line at the bottom of every page, under the business, the title and "Page 1 of 2". */
  footer: string;
  /** The site's own colors. Any left out are the plain black and gray of `PDF_COLORS`. */
  colors?: Partial<PdfColors>;
}

type Style = 'regular' | 'bold' | 'heavy' | 'slanted';
const FONT: Record<Style, string> = { regular: 'F1', bold: 'F2', heavy: 'F2', slanted: 'F3' };

/** Plain black and gray: a site that sets no colors gets no one else's brand. */
export const PDF_COLORS: Readonly<PdfColors> = { ink: '#111111', accent: '#333333', muted: '#555555' };

/** A color the way a PDF writes it: red, green and blue from 0 to 1. Anything but `#rrggbb` would break the file. */
function pdfColor(hex: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new RangeError(`A PDF color must look like #1a2b3c, not ${JSON.stringify(hex)}.`);
  return [1, 3, 5].map((at) => (parseInt(hex.slice(at, at + 2), 16) / 255).toFixed(3)).join(' ');
}

const encode = (text: string): number[] => [...text.normalize('NFC')].map((ch) => codeOf(ch) ?? 63);
/** Times Italic, used for signatures, is narrower than Helvetica for nearly every name, so Helvetica's widths do for it. */
const measure = (codes: number[], size: number, style: Style): number =>
  codes.reduce((n, c) => n + widthOf(c, style === 'bold' || style === 'heavy' ? 'bold' : 'regular'), 0) * size / 1000;

function wrap(text: string, size: number, style: Style, width: number): number[][] {
  const lines: number[][] = [];
  for (const row of text.normalize('NFC').split('\n')) {
    let current: number[] = [];
    for (const word of row.split(/\s+/).filter(Boolean)) {
      let codes = encode(word);
      const joined = current.length ? [...current, 32, ...codes] : codes;
      if (measure(joined, size, style) <= width) { current = joined; continue; }
      if (current.length) lines.push(current);
      // A word wider than the space, such as a long web address, is split.
      while (measure(codes, size, style) > width) {
        let n = 1;
        while (n < codes.length && measure(codes.slice(0, n + 1), size, style) <= width) n++;
        lines.push(codes.slice(0, n));
        codes = codes.slice(n);
      }
      current = codes;
    }
    lines.push(current);
  }
  return lines;
}

const literal = (codes: number[]): string => `(${codes.map((c) => (c === 40 || c === 41 || c === 92 ? `\\${String.fromCharCode(c)}` : c < 127 ? String.fromCharCode(c) : `\\${c.toString(8)}`)).join('')})`;
const n2 = (n: number): string => n.toFixed(2);

function drawText(codes: number[], x: number, y: number, size: number, style: Style, color: string): string {
  // The built-in fonts have no heavy weight, so a heavy title is bold with a fine outline.
  const outline = style === 'heavy' ? `${color} RG ${n2(size * 0.028)} w 2 Tr ` : '0 Tr ';
  return `BT /${FONT[style]} ${size} Tf ${color} rg ${outline}${n2(x)} ${n2(y)} Td ${literal(codes)} Tj ET\n`;
}
const drawLine = (x1: number, y1: number, x2: number, y2: number, width: number, color: string): string =>
  `${color} RG ${width > 2 ? 0 : 2} J ${width} w ${n2(x1)} ${n2(y1)} m ${n2(x2)} ${n2(y2)} l S\n`;
const drawBox = (x: number, y: number, w: number, h: number, color: string): string => `${color} RG 1.2 w ${n2(x)} ${n2(y)} ${n2(w)} ${n2(h)} re S\n`;

/** A filled circle with a white number in it. */
function drawNumber(value: number, cx: number, cy: number, color: string): string {
  const r = 6.6, k = r * 0.5523, codes = encode(String(value)), size = value > 9 ? 7.5 : 9;
  return `${color} rg ${n2(cx + r)} ${n2(cy)} m ${n2(cx + r)} ${n2(cy + k)} ${n2(cx + k)} ${n2(cy + r)} ${n2(cx)} ${n2(cy + r)} c `
    + `${n2(cx - k)} ${n2(cy + r)} ${n2(cx - r)} ${n2(cy + k)} ${n2(cx - r)} ${n2(cy)} c ${n2(cx - r)} ${n2(cy - k)} ${n2(cx - k)} ${n2(cy - r)} ${n2(cx)} ${n2(cy - r)} c `
    + `${n2(cx + k)} ${n2(cy - r)} ${n2(cx + r)} ${n2(cy - k)} ${n2(cx + r)} ${n2(cy)} c f\n${drawText(codes, cx - measure(codes, size, 'bold') / 2, cy - size * 0.36, size, 'bold', '1 1 1')}`;
}

const LEADING = 1.3;
const BODY = 10.5;
const LABEL = 8.5;
/** Inside space of a box. */
const PAD = 8;

export function renderPdf({ title, business, subtitle, logo, blocks, footer, colors }: PdfDocument): Uint8Array<ArrayBuffer> {
  const INK = pdfColor(colors?.ink ?? PDF_COLORS.ink), ACCENT = pdfColor(colors?.accent ?? PDF_COLORS.accent), MUTED = pdfColor(colors?.muted ?? PDF_COLORS.muted);
  const { width, height, margin, top, bottom } = PAGE;
  /** A line of the usual weight, around boxes and framed sections. */
  const rule = (x1: number, y1: number, x2: number, y2: number): string => drawLine(x1, y1, x2, y2, 1.2, INK);
  const pages: string[] = [];
  let y = 0;
  /** While a framed section is open, its sides follow the text down, page after page. */
  let framed = false;
  const add = (s: string): void => { pages[pages.length - 1] += s; };

  // The header is the same on every page.
  const logoScale = logo ? Math.min(48 / logo.height, 64 / logo.width) : 0;
  const logoSize = logo ? { w: logo.width * logoScale, h: logo.height * logoScale } : null;
  const textX = margin + (logoSize ? Math.max(logoSize.w, 34) + 14 : 0);
  const headWidth = width - margin - textX;
  const titleSize = measure(encode(title), 19, 'heavy') <= headWidth ? 19 : 15;
  const titleLines = wrap(title, titleSize, 'heavy', headWidth);
  const nameLines = wrap(business, 10.5, 'bold', headWidth), nameLeading = 10.5 * 1.2;
  const headHeight = Math.max(logoSize?.h ?? 0, 13 + (nameLines.length - 1) * nameLeading + titleLines.length * titleSize * 1.15 + 14);
  let header = '';
  {
    let at = height - top;
    if (logoSize) header += `q ${n2(logoSize.w)} 0 0 ${n2(logoSize.h)} ${n2(margin)} ${n2(at - logoSize.h)} cm /Logo Do Q\n`;
    at -= 10;
    nameLines.forEach((line, i) => { if (i) at -= nameLeading; header += drawText(line, textX, at, 10.5, 'bold', ACCENT); });
    for (const line of titleLines) { at -= titleSize * 1.12; header += drawText(line, textX, at, titleSize, 'heavy', INK); }
    header += drawText(encode(subtitle), textX, at - 14, 10, 'regular', MUTED);
    header += drawLine(margin, height - top - headHeight - 8, width - margin, height - top - headHeight - 8, 3.2, INK);
  }
  const start = height - top - headHeight - 8 - 12;
  const room = start - bottom;

  const newPage = (): void => {
    if (framed) add(rule(margin, y, width - margin, y));
    pages.push(header);
    y = start;
    if (framed) add(rule(margin, y, width - margin, y));
  };
  const down = (h: number): void => {
    if (framed) add(rule(margin, y, margin, y - h) + rule(width - margin, y, width - margin, y - h));
    y -= h;
  };
  /** Starts a new page when this much doesn't fit, unless no page could hold it. */
  const need = (h: number): void => { if (y - h < bottom && (h <= room || y < start)) newPage(); };

  const lineAt = (codes: number[], x: number, size: number, style: Style, color = INK): void => {
    const h = size * LEADING;
    if (y - h < bottom) newPage();
    add(drawText(codes, x, y - h * 0.78, size, style, color));
    down(h);
  };

  const cellSize = (c: PdfCell): number => (c.signature ? 18 : BODY);
  const cellLines = (c: PdfCell, w: number): number[][] => wrap(c.value, cellSize(c), c.signature ? 'slanted' : 'regular', w - PAD * 2);
  const widthsOf = (row: PdfCell[], widths: [number, number]): number[] => (row.length === 1 ? [INNER] : row.map((_, i) => INNER * (widths[i] ?? 0.5)));
  const rowHeight = (row: PdfCell[], widths: [number, number]): number => {
    const w = widthsOf(row, widths);
    return Math.max(...row.map((c, i) => PAD + LABEL * LEADING + cellLines(c, w[i] ?? INNER).length * cellSize(c) * LEADING + PAD));
  };
  const drawRow = (row: PdfCell[], widths: [number, number]): void => {
    const h = rowHeight(row, widths), w = widthsOf(row, widths);
    let x = margin;
    row.forEach((c, i) => {
      const cw = w[i] ?? INNER;
      add(drawBox(x, y - h, cw, h, INK));
      add(drawText(encode(c.label), x + PAD, y - PAD - LABEL * 0.8, LABEL, 'bold', ACCENT));
      cellLines(c, cw).forEach((line, n) => {
        const size = cellSize(c), at = y - PAD - LABEL * LEADING - n * size * LEADING - size * LEADING * 0.8;
        add(drawText(line, x + PAD, at, size, c.signature ? 'slanted' : 'regular', INK));
      });
      x += cw;
    });
    y -= h;
  };

  const HALF: [number, number] = [0.5, 0.5];
  const drawGrid = (rows: PdfCell[][], widths: [number, number]): void => {
    y -= 9;
    need(rows.reduce((n, r) => n + rowHeight(r, widths), 0));
    for (const row of rows) { need(rowHeight(row, widths)); drawRow(row, widths); }
    y -= 8;
  };

  const drawSection = (b: Extract<PdfBlock, { kind: 'section' }>): void => {
    const inset = b.initials ? 11 : 0, x = margin + inset, textWidth = INNER - inset * 2, headingX = x + 20;
    const heading = wrap(b.heading, 12.5, 'heavy', textWidth - 20);
    const paragraphs = b.paragraphs.map((p) => wrap(p, BODY, 'regular', textWidth));
    const headingHeight = heading.length * 12.5 * LEADING + 3;
    const initials = b.initials ?? [];
    const rows = initials.length ? rowHeight(initials, HALF) : 0;
    const all = headingHeight + paragraphs.reduce((n, p) => n + p.length * BODY * LEADING + 5, 0) + rows + inset * 2;
    y -= 13;
    // A framed section stays whole when a page can hold it; others keep their heading with its first lines.
    need(b.initials && all <= room ? all : headingHeight + inset + 2 * BODY * LEADING);
    if (b.initials) { add(rule(margin, y, width - margin, y)); framed = true; down(inset); }
    add(drawNumber(b.number, x + 6.6, y - 12.5 * LEADING * 0.52, INK));
    for (const line of heading) lineAt(line, headingX, 12.5, 'heavy');
    down(3);
    paragraphs.forEach((p, i) => { if (i) down(5); for (const line of p) lineAt(line, x, BODY, 'regular'); });
    if (b.initials) {
      down(inset - 2);
      if (y - rows < bottom) newPage();
      framed = false;
      drawRow(initials, HALF);
      y -= 6;
    }
  };

  const drawNote = (b: Extract<PdfBlock, { kind: 'note' }>): void => {
    const lines = b.lines.map((l) => wrap(l, 8.5, 'regular', INNER));
    y -= 6;
    need((b.heading ? 9 * LEADING + 2 : 0) + lines.flat().length * 8.5 * LEADING);
    if (b.heading) { lineAt(encode(b.heading), margin, 9, 'bold', ACCENT); y -= 2; }
    for (const line of lines.flat()) lineAt(line, margin, 8.5, 'regular', MUTED);
  };

  newPage();
  for (const b of blocks) {
    if (b.kind === 'grid') drawGrid(b.rows, b.widths ?? HALF);
    else if (b.kind === 'section') drawSection(b);
    else drawNote(b);
  }

  for (const [i] of pages.entries()) {
    const page = encode(`Page ${i + 1} of ${pages.length}`), right = width - margin - measure(page, 8.5, 'regular');
    // The header has both in full, so a long pair can be shortened here.
    const foot = wrap(`${business} | ${title}`, 8.5, 'regular', right - margin - 22);
    pages[i] += drawLine(margin, 50, width - margin, 50, 0.75, INK)
      + drawText(foot.length > 1 ? [...(foot[0] ?? []), 133] : foot[0] ?? [], margin, 39, 8.5, 'regular', MUTED)
      + drawText(page, right, 39, 8.5, 'regular', MUTED)
      + drawText(encode(footer), margin, 28, 7, 'regular', MUTED);
  }

  const first = logo ? 8 : 7;
  const font = (name: string): string => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  const resources = `<< /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >>${logo ? ' /XObject << /Logo 7 0 R >>' : ''} >>`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${first + i * 2} 0 R`).join(' ')}] >>`,
    font('Helvetica'), font('Helvetica-Bold'), font('Times-Italic'),
    `<< /Title ${literal(encode(title.replace(/\s+/g, ' ')))} >>`,
    ...(logo ? [`<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${logo.data.length + 1} >>\nstream\n${logo.data}>endstream`] : []),
    ...pages.flatMap((content, i) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources ${resources} /Contents ${first + 1 + i * 2} 0 R >>`,
      `<< /Length ${content.length} >>\nstream\n${content}endstream`,
    ]),
  ];
  // Everything written is ASCII, so string positions are byte positions, which the table at the end needs.
  let out = '%PDF-1.4\n';
  const offsets = objects.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out) as Uint8Array<ArrayBuffer>;
}
