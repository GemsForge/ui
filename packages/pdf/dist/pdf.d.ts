/** The characters the fonts don't have, each once. */
export declare const pdfMissing: (text: string) => string[];
/** True when every character can be shown exactly. Otherwise no PDF is made: a changed name would be a wrong record. */
export declare const pdfCanShow: (text: string) => boolean;
/** A picture ready to embed: a color JPEG, as hex (`pdfLogo` reads one). */
export interface PdfImage {
    width: number;
    height: number;
    data: string;
}
export interface PdfCell {
    label: string;
    value: string; /** Set larger and slanted, for a typed signature. */
    signature?: boolean;
}
export type PdfBlock = 
/** Boxes in rows. `widths` are shares of the page width for rows of two. */
{
    kind: 'grid';
    rows: PdfCell[][];
    widths?: [number, number];
}
/** A numbered section. With `initials` it is framed, with those boxes along the bottom. */
 | {
    kind: 'section';
    number: number;
    heading: string;
    paragraphs: string[];
    initials?: PdfCell[];
}
/** Small print, kept together. */
 | {
    kind: 'note';
    heading?: string;
    lines: string[];
};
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
/** Plain black and gray: a site that sets no colors gets no one else's brand. */
export declare const PDF_COLORS: Readonly<PdfColors>;
export declare function renderPdf({ title, business, subtitle, logo, blocks, footer, colors }: PdfDocument): Uint8Array<ArrayBuffer>;
//# sourceMappingURL=pdf.d.ts.map