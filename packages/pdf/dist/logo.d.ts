import type { PdfImage } from './pdf.js';
/** The largest file taken, in bytes. A logo 400 pixels a side is usually under 30 KB. */
export declare const SMALL_LOGO_BYTES = 200000;
/** The size of a small color JPEG, read from its header; null for anything else. */
export declare function jpegSize(bytes: Uint8Array): {
    width: number;
    height: number;
} | null;
/** A small color JPEG as `renderPdf` takes it; null for anything else, so the PDF can go without. */
export declare function pdfLogo(file: ArrayBuffer): PdfImage | null;
//# sourceMappingURL=logo.d.ts.map